/** The one blue card in the app — water. Points at the P12 trough check. */
export default function WaterCard() {
  return (
    <section className="water-card" aria-label="Water check">
      <p className="label-caps">Water system</p>
      <h3>Check the P12 trough</h3>
      <p>
        P12 has one trough for 350 cows on a long walk. Slow water flow is the first thing to rule
        out — time how fast the trough refills after the herd drinks.
      </p>
    </section>
  );
}
