import type { Metadata } from "next";
import { IntegrationsDocs } from "@/components/IntegrationsDocs";

export const metadata: Metadata = {
  title: "TrueInk Integrations",
  description: "Integrator reference for TrueInk network metadata, launch identification, and public Ink endpoints.",
};

export default function IntegrationsPage() {
  return (
    <article>
      <div className="kicker">Integrators</div>
      <h1>Integrations</h1>
      <p className="lede">
        Public reference for platforms and aggregators that read TrueInk scores, launches, and Ink token data.
      </p>
      <IntegrationsDocs />
    </article>
  );
}
