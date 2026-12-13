import { decodeAmenities } from "@/lib/listing/amenities";
import { detailLabel, isAmenitiesField, shownDetails } from "@/lib/listing/listing-details";
import type { ListingView } from "@/lib/listing/listing-labels";
import type { FieldDef, Registry } from "@/lib/listing/use-registry";

/**
 * The assistant's follow-up questions: every control the manual form would show and the Draft has no value for, one question at a time, by topic. Which
 * fields exist and apply comes from the registry; this only says which topic a field belongs to. A field no topic names lands in
 * "A few more details", so a new registry field is offered without a change here.
 */

export const AMENITIES_CARD = "amenities";
export const NOTES_CARD = "notes";

const TOPICS: { key: string; title: string; fields: string[] }[] = [
  { key: "rooms", title: "Rooms and parking", fields: ["kitchens", "drawing_rooms", "dining_rooms", "tv_lounges", "study_rooms", "prayer_rooms", "store_rooms", "laundry_rooms", "powder_rooms", "servant_quarters", "parking_spaces", "conference_rooms", "bedrooms", "bathrooms"] },
  { key: "building", title: "The building and its condition", fields: ["condition", "furnishing", "construction_year", "construction_status", "occupancy_status", "covered_area_sqft", "total_floors", "floor_number", "building_floors", "basement", "lift", "balcony_or_terrace", "building_security", "building_lobby", "intercom", "ceiling_height_ft", "business_use", "business_centre_facilities", "frontage_ft"] },
  { key: "plot", title: "The plot", fields: ["possession_status", "plot_width", "plot_depth", "road_width_ft", "road_access", "corner_plot", "park_facing", "main_boulevard", "boundary_wall", "orientation", "development_status", "balloting_status", "plot_file_status"] },
  { key: "utilities", title: "Utilities and charges", fields: ["electricity", "water", "gas", "sewerage", "backup_electricity", "three_phase_electricity", "power_load_kw", "utility_electricity_included", "utility_gas_included", "utility_water_included", "utility_internet_included", "maintenance_charges"] },
  { key: "money", title: "Payment and terms", fields: ["price_negotiable", "payment_type", "down_payment", "total_installment_price", "monthly_installment", "remaining_installments", "security_deposit", "advance_rent", "minimum_lease_months", "notice_period_days", "availability_date", "possession_availability", "occupant_restrictions", "pets_allowed"] },
  { key: "legal", title: "Documents and approvals", fields: ["title_document_type", "approval_authority", "approval_information", "approval_reference_number", "mortgage_declaration"] },
  { key: "location", title: "The exact address", fields: ["society", "phase", "sector", "block", "street", "house_number"] },
];

/** Chosen elsewhere (the chat, the form's own lists) or too technical to ask on a card. */
const NOT_ON_CARDS = new Set(["city", "locality", "latitude", "longitude"]);

/** Only asked once the payment is by installments. */
const INSTALLMENT_FIELDS = new Set(["down_payment", "total_installment_price", "monthly_installment", "remaining_installments"]);

/** Counts that are quicker to tap than to type; any other number can still be typed. */
const COUNTS = new Set(["bedrooms", "bathrooms", "kitchens", "drawing_rooms", "dining_rooms", "tv_lounges", "study_rooms", "prayer_rooms", "store_rooms", "laundry_rooms", "powder_rooms", "servant_quarters", "parking_spaces", "conference_rooms"]);
export const isCount = (def: FieldDef): boolean => def.type === "integer" && COUNTS.has(def.id);

/** How each detail is asked. A field with no line here is asked by its label. */
const QUESTIONS: Record<string, string> = {
  bedrooms: "How many bedrooms does it have?",
  bathrooms: "How many bathrooms does it have?",
  kitchens: "How many kitchens?",
  drawing_rooms: "How many drawing rooms?",
  dining_rooms: "How many dining rooms?",
  tv_lounges: "How many TV lounges?",
  study_rooms: "How many study rooms?",
  prayer_rooms: "How many prayer rooms?",
  store_rooms: "How many store rooms?",
  laundry_rooms: "How many laundry rooms?",
  powder_rooms: "How many powder rooms?",
  servant_quarters: "How many servant quarters?",
  parking_spaces: "How many cars can park there?",
  conference_rooms: "How many conference rooms?",
  condition: "What condition is it in?",
  furnishing: "Does it come furnished?",
  construction_year: "Which year was it built?",
  construction_status: "Is the construction finished?",
  occupancy_status: "Who is in it now?",
  covered_area_sqft: "How big is the covered area, in square feet?",
  total_floors: "How many floors does it have?",
  floor_number: "Which floor is it on?",
  building_floors: "How many floors does the building have?",
  basement: "Is there a basement?",
  lift: "Is there a lift?",
  balcony_or_terrace: "Is there a balcony or terrace?",
  backup_electricity: "Is there backup electricity?",
  corner_plot: "Is it a corner plot?",
  park_facing: "Does it face a park?",
  main_boulevard: "Is it on a main boulevard?",
  boundary_wall: "Does it have a boundary wall?",
  possession_status: "What is the possession status?",
  road_access: "What kind of road is it on?",
  plot_width: "How wide is the plot, in feet?",
  plot_depth: "How deep is the plot, in feet?",
  road_width_ft: "How wide is the road in front, in feet?",
  electricity: "What about electricity?",
  water: "What about water?",
  gas: "What about gas?",
  sewerage: "What about sewerage?",
  price_negotiable: "Is the price negotiable?",
  payment_type: "How can the buyer pay?",
  down_payment: "How much is the down payment?",
  total_installment_price: "What is the total price on installments?",
  monthly_installment: "How much is each monthly installment?",
  remaining_installments: "How many installments are left?",
  security_deposit: "How much is the security deposit?",
  advance_rent: "How much rent is paid in advance?",
  minimum_lease_months: "What is the shortest lease, in months?",
  notice_period_days: "How many days of notice are needed?",
  availability_date: "From which date is it available?",
  possession_availability: "When can the buyer move in?",
  occupant_restrictions: "Who may rent it?",
  pets_allowed: "Are pets allowed?",
  title_document_type: "Which ownership document do you have?",
  society: "Which society is it in?",
  phase: "Which phase?",
  sector: "Which sector?",
  block: "Which block?",
  street: "Which street?",
  house_number: "What is the house number?",
  video_tour_url: "Do you have a video tour link?",
};

/** One thing the assistant asks. `def` is the field it saves; the amenities and the free note have none. */
export type DetailStep = { key: string; topic: string; question: string; def: FieldDef | null };

/** Everything still worth asking about this Draft, one question at a time, in topic order: unanswered fields only. */
export function detailSteps(registry: Registry, listing: ListingView): DetailStep[] {
  const all = shownDetails(registry, listing);
  const open = all.filter(
    (def) =>
      !isAmenitiesField(def) &&
      !NOT_ON_CARDS.has(def.id) &&
      !Object.hasOwn(listing.details, def.id) &&
      (!INSTALLMENT_FIELDS.has(def.id) || (listing.details.payment_type ?? "").includes("install")),
  );
  const step = (topic: string) => (def: FieldDef): DetailStep => ({
    key: def.id,
    topic,
    question: Object.hasOwn(QUESTIONS, def.id) ? QUESTIONS[def.id] : `${detailLabel(def.id, listing.fields.category)}?`,
    def,
  });
  const named = new Set(TOPICS.flatMap((topic) => topic.fields));
  const steps = TOPICS.flatMap((topic) => topic.fields.flatMap((id) => open.filter((def) => def.id === id)).map(step(topic.title)));
  steps.push(...open.filter((def) => !named.has(def.id)).map(step("A few more details")));
  // Amenities: offered until the Seller has said one that the property itself has.
  const answered = Object.keys(decodeAmenities(listing.details.amenities ?? "")).some((code) => !code.startsWith("nearby_"));
  if (all.some(isAmenitiesField) && !answered) steps.unshift({ key: AMENITIES_CARD, topic: "Features and surroundings", question: "What does it have, and what is nearby? Tap all that apply.", def: null });
  return [...steps, { key: NOTES_CARD, topic: "Anything else", question: "Anything else buyers should know? Write it in your own words.", def: null }];
}
