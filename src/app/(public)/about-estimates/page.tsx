import type { Metadata } from "next";

export const metadata: Metadata = { title: "About AI Price Estimates | EstateAI" };

// The facts here follow the backend's docs/modules/valuation.md: change them together.
export default function AboutEstimatesPage() {
  return (
    <div className="space-y-5">
      <header className="border-b border-line pb-5">
        <p className="eyebrow mb-2">Valuation guide</p>
        <h1 className="page-title mb-2">About AI Price Estimates</h1>
        <p className="muted mb-0">
          An AI Price Estimate is an AI-generated approximation of a property’s price. It is not a verified market valuation or a guaranteed
          return.
        </p>
      </header>
      <section className="card" aria-labelledby="about-source">
        <h2 id="about-source" className="section-title">
          Where the figures come from
        </h2>
        <p>
          The figures come from a model trained on synthetic data about Karachi: data generated for this project from stated assumptions, not
          collected from real sales or adverts. How accurate the model is on that data says nothing about how accurate it is for the real
          market.
        </p>
      </section>
      <section className="card" aria-labelledby="about-inputs">
        <h2 id="about-inputs" className="section-title">
          What an estimate uses
        </h2>
        <ul className="mb-3 list-disc space-y-1 pl-5">
          <li>Property type and locality</li>
          <li>Area (with the marla size where it applies) and covered area</li>
          <li>Bedrooms, bathrooms, construction year and condition</li>
          <li>Corner plot, road width and development status</li>
          <li>The number of amenities marked as present</li>
        </ul>
        <p className="text-muted">It does not use the asking price, the street or house number, map coordinates, phone numbers, the title, the description or images.</p>
      </section>
      <section className="card" aria-labelledby="about-drivers">
        <h2 id="about-drivers" className="section-title">
          What moves the price
        </h2>
        <p>
          For each detail, the model estimates the same property again with only that detail swapped for a typical one: for example a typical
          Karachi locality, or a building in good condition. The difference is shown as a percentage. It explains what the model does, not what
          the market will pay, and the percentages do not add up to a total.
        </p>
      </section>
      <section className="card" aria-labelledby="about-forecast">
        <h2 id="about-forecast" className="section-title">
          The 5-Year Price Forecast
        </h2>
        <p>
          The forecast is learnt from a history of 40,000 property sales from 2018 to 2026. For each locality the model first separates real
          price movement from changes in the kind of property that happened to sell, then follows that locality’s own trend five years
          ahead. The shaded range is wider where prices have been less steady, and widens the further ahead it looks.
        </p>
        <p>
          We tested it by letting it see sales only up to 2023 and asking about 2026: on average it was off by 4%, compared with 6% for one
          fixed growth rate and 22% for assuming prices stay the same.
        </p>
        <p className="text-muted">
          The sales history is sample data generated for this project, not real market records. The forecast is not a guaranteed return.
        </p>
      </section>
      <section className="card" aria-labelledby="about-limits">
        <h2 id="about-limits" className="section-title">
          Limitations
        </h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Estimates approximate asking prices, not transaction prices.</li>
          <li>Only houses, apartments and residential plots for sale, in covered Karachi localities. Other properties show no figure.</li>
          <li>It cannot see the property, so build quality, view, legal status and anything not listed above are not reflected.</li>
          <li>Use it as one reference next to your own research and professional advice.</li>
        </ul>
      </section>
    </div>
  );
}
