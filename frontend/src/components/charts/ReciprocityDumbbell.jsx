import { useMemo } from "react";
import {
  ComposedChart, BarChart, Bar, Scatter, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Cell, LabelList,
} from "recharts";
import "./Charts.css";

const BLUE = "#2a78d6";
const RED = "#e34948";
const RED_LIGHT = "#f3a3a2";
const pct = (v) => `${Math.round(v * 100)}%`;

function PairTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <strong>{d.strong} and {d.weak}</strong>
      <br />
      {d.strong} labels naming {d.weak}: {pct(d.hi)}
      <br />
      {d.weak} labels naming {d.strong}: {pct(d.lo)}
    </div>
  );
}

function BinTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <strong>{d.label}%: {d.count} pairs</strong>
      {d.pairs.map((p) => (
        <div key={p}>{p}</div>
      ))}
    </div>
  );
}

// `table` = { meta, rows } from the backend (see data/analysis.js)
export default function ReciprocityDumbbell({ table }) {
  // Pairs named on both labels, oriented so the drug that documents more comes first
  const twoWay = useMemo(
    () =>
      table.rows
        .filter((r) => r.status === "Two-way")
        .map((r) => {
          const flip = r.bToA > r.aToB;
          const strong = flip ? r.drugB : r.drugA;
          const weak = flip ? r.drugA : r.drugB;
          const hi = Math.max(r.aToB, r.bToA);
          const lo = Math.min(r.aToB, r.bToA);
          return { strong, weak, hi, lo, range: [lo, hi], label: `${strong} ↔ ${weak}` };
        })
        .sort((a, b) => (b.hi - b.lo) - (a.hi - a.lo)),
    [table]
  );

  // Pairs named on one label only, binned by the documenting side's share
  const oneWay = useMemo(() => table.rows.filter((r) => r.status === "One-way"), [table]);
  const bins = useMemo(() => {
    const out = Array.from({ length: 10 }, (_, i) => ({
      label: `${i * 10}–${i * 10 + 10}`, start: i / 10, count: 0, pairs: [],
    }));
    for (const r of oneWay) {
      const bin = out[Math.min(9, Math.floor(r.aToB * 10 + 1e-9))];
      bin.count += 1;
      bin.pairs.push(`${r.drugA} → ${r.drugB} (${pct(r.aToB)})`);
    }
    return out;
  }, [oneWay]);

  const strongOneWay = oneWay.filter((r) => r.aToB >= 0.5).length;
  const excluded = table.rows.length - twoWay.length - oneWay.length;
  const testable = twoWay.length + oneWay.length;
  const share = (n) => `${Math.round((n / testable) * 100)}%`;
  const split = [{ name: "Pairs", oneWay: oneWay.length, twoWay: twoWay.length }];

  return (
    <div className="chart-block">
      <h3 className="chart-panel-title">(a) {testable} testable interaction pairs</h3>
      <ResponsiveContainer width="100%" height={48}>
        <BarChart data={split} layout="vertical" margin={{ top: 0, right: 20, bottom: 0, left: 10 }}>
          <XAxis type="number" domain={[0, testable]} hide />
          <YAxis type="category" dataKey="name" hide />
          <Bar dataKey="oneWay" stackId="split" fill={RED} isAnimationActive={false}>
            <LabelList
              position="center" fill="#fff" fontSize={14} fontWeight={600}
              formatter={() => `Named on one label only: ${oneWay.length} pairs (${share(oneWay.length)})`}
            />
          </Bar>
          <Bar dataKey="twoWay" stackId="split" fill={BLUE} isAnimationActive={false}>
            <LabelList
              position="center" fill="#fff" fontSize={14} fontWeight={600}
              formatter={() => `Both: ${twoWay.length} (${share(twoWay.length)})`}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>

      <div className="chart-pair">
        <div>
          <h3 className="chart-panel-title">(b) Named on both labels ({twoWay.length} pairs)</h3>
          <ul className="chart-legend">
            <li><span className="legend-swatch legend-swatch--round" style={{ background: BLUE }} />First drug's labels name the second</li>
            <li><span className="legend-swatch legend-swatch--round" style={{ background: RED }} />Second drug's labels name the first</li>
          </ul>
          <ResponsiveContainer width="100%" height={60 + twoWay.length * 30}>
            <ComposedChart data={twoWay} layout="vertical" margin={{ top: 10, right: 20, bottom: 30, left: 10 }}>
              <CartesianGrid horizontal={false} stroke="#e4e4e4" />
              <XAxis
                type="number" domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]} tickFormatter={pct}
                label={{ value: "Share of labels that name the partner", position: "bottom", offset: 10 }}
              />
              <YAxis type="category" dataKey="label" width={230} interval={0} tick={{ fontSize: 12 }} />
              <Tooltip content={<PairTooltip />} cursor={{ fill: "rgba(0,0,0,0.04)" }} />
              <Bar dataKey="range" barSize={3} fill="#b9b9b9" isAnimationActive={false} />
              <Scatter dataKey="lo" fill={RED} stroke="#fff" strokeWidth={1.5} isAnimationActive={false} />
              <Scatter dataKey="hi" fill={BLUE} stroke="#fff" strokeWidth={1.5} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div>
          <h3 className="chart-panel-title">(c) Named on one label only ({oneWay.length} pairs)</h3>
          <ul className="chart-legend">
            <li><span className="legend-swatch" style={{ background: RED }} />{strongOneWay} pairs at 50% or more</li>
            <li><span className="legend-swatch" style={{ background: RED_LIGHT }} />{oneWay.length - strongOneWay} pairs under 50%</li>
          </ul>
          <ResponsiveContainer width="100%" height={60 + twoWay.length * 30}>
            <BarChart data={bins} barCategoryGap={2} margin={{ top: 10, right: 20, bottom: 30, left: 10 }}>
              <CartesianGrid vertical={false} stroke="#e4e4e4" />
              <XAxis
                dataKey="label" interval={0} tick={{ fontSize: 11 }}
                label={{ value: "Share of the naming drug's labels (%)", position: "bottom", offset: 10 }}
              />
              <YAxis
                allowDecimals={false} ticks={[0, 5, 10, 15, 20, 25]} domain={[0, 28]}
                label={{ value: "Number of pairs", angle: -90, position: "insideLeft", style: { textAnchor: "middle" } }}
              />
              <Tooltip content={<BinTooltip />} cursor={{ fill: "rgba(0,0,0,0.04)" }} />
              <Bar dataKey="count" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                {bins.map((b) => (
                  <Cell key={b.label} fill={b.start >= 0.5 ? RED : RED_LIGHT} />
                ))}
                <LabelList dataKey="count" position="top" fontSize={12} fill="#333" formatter={(v) => (v > 0 ? v : "")} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <p className="chart-hint">
        In every pair in (c), none of the partner's labels name the naming drug. Hover over a bar to see its
        pairs. {excluded} pairs are not shown because one drug only exists inside combination products, so
        the reverse direction could not be measured.
      </p>
    </div>
  );
}
