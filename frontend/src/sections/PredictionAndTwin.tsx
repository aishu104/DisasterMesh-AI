import React, { useState } from 'react';
import { Brain, Cpu, FlaskConical, Sliders } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api';
import { DigitalTwinCanvas } from '../components/DigitalTwinCanvas';
import { RiskBadge } from '../components/RiskBadge';
import type { FloodPredictionResult, MLModelInfo, Village } from '../types';

interface PredictionProps {
  villages: Village[];
  modelInfo: MLModelInfo;
}

export const PredictionSection: React.FC<PredictionProps> = ({ villages, modelInfo }) => {
  const [rainfall, setRainfall] = useState(195);
  const [waterLevel, setWaterLevel] = useState(8.1);
  const [riseRate, setRiseRate] = useState(0.6);
  const [soilMoisture, setSoilMoisture] = useState(88);
  const [histIndex, setHistIndex] = useState(0.75);
  const [result, setResult] = useState<FloodPredictionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runPrediction = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.predictFlood({
        rainfall_mm: rainfall,
        water_level_m: waterLevel,
        river_rise_rate_mh: riseRate,
        soil_moisture_pct: soilMoisture,
        historical_flood_index: histIndex,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prediction failed');
    } finally {
      setLoading(false);
    }
  };

  const importanceData = Object.entries(modelInfo.feature_importances_pct).map(([k, v]) => ({
    feature: k.replace(/_/g, ' '),
    importance: v,
  }));

  const probData = result
    ? Object.entries(result.probabilities).map(([cls, pct]) => ({
        className: cls,
        probability: pct,
      }))
    : [];

  return (
    <div className="space-y-6">
      {/* Synthetic Dataset Disclosure */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-4">
        <div className="flex items-start gap-3">
          <FlaskConical className="mt-0.5 h-5 w-5 text-cyan-400" />
          <div>
            <h2 className="text-sm font-semibold text-white">
              Scikit-learn Flood-Risk Machine Learning Engine
            </h2>
            <p className="text-xs text-slate-300">
              Model: <span className="font-semibold text-cyan-300">{modelInfo.algorithm}</span> · Validation Accuracy:{' '}
              <span className="font-semibold text-emerald-300">{modelInfo.validation_accuracy_pct}%</span> · Label:{' '}
              <span className="underline decoration-cyan-500/50">{modelInfo.data_label}</span>
            </p>
          </div>
        </div>
        <span className="rounded-full border border-cyan-500/40 bg-cyan-500/10 px-3 py-1 text-[11px] font-medium text-cyan-300">
          Offline Local Inference Ready
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Interactive Predictor Form */}
        <form onSubmit={runPrediction} className="rounded-xl border border-slate-800 bg-[#091426] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Brain className="h-4 w-4 text-blue-400" /> Test Custom Flood Prediction
            </h3>
            <button
              type="button"
              onClick={() => {
                setRainfall(245);
                setWaterLevel(9.4);
                setRiseRate(0.95);
                setSoilMoisture(94);
                setHistIndex(0.85);
              }}
              className="text-xs text-cyan-400 hover:underline"
            >
              Load Cyclone Extreme
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <label className="space-y-1">
              <span className="text-slate-300">Rainfall (mm / 24h)</span>
              <input
                type="number"
                min={0}
                max={600}
                step={1}
                value={rainfall}
                onChange={(e) => setRainfall(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white focus:border-blue-500 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">River Water Level (m)</span>
              <input
                type="number"
                min={0}
                max={20}
                step={0.1}
                value={waterLevel}
                onChange={(e) => setWaterLevel(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white focus:border-blue-500 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">River Rise Rate (m/h)</span>
              <input
                type="number"
                min={-2}
                max={5}
                step={0.05}
                value={riseRate}
                onChange={(e) => setRiseRate(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white focus:border-blue-500 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Soil Moisture (%)</span>
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={soilMoisture}
                onChange={(e) => setSoilMoisture(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white focus:border-blue-500 focus:outline-none"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-slate-300">Historical Flood Index (0.0 – 1.0)</span>
              <input
                type="number"
                min={0}
                max={1}
                step={0.05}
                value={histIndex}
                onChange={(e) => setHistIndex(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-[#060f1e] px-3 py-2 text-white focus:border-blue-500 focus:outline-none"
              />
            </label>
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
          >
            {loading ? 'Running Scikit-learn Inference...' : 'Predict Flood Risk'}
          </button>

          {result && (
            <div className="rounded-lg border border-slate-700 bg-[#060f1e] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-400">Predicted Class</span>
                  <div className="mt-1 flex items-center gap-2">
                    <RiskBadge level={result.risk_level} size="md" />
                    <span className="text-sm font-bold text-white">Score: {result.risk_score}/100</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-400">Confidence</span>
                  <div className="text-xl font-bold text-cyan-300">{result.confidence}%</div>
                </div>
              </div>

              <div className="h-32 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={probData} layout="vertical">
                    <XAxis type="number" domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                    <YAxis dataKey="className" type="category" stroke="#cbd5e1" fontSize={11} width={70} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0f203c', borderColor: '#1e3a5f', color: '#fff' }}
                    />
                    <Bar dataKey="probability" fill="#38bdf8" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Explainable Factors
                </div>
                <ul className="mt-1 list-disc pl-4 text-xs text-slate-300 space-y-0.5">
                  {result.contributing_factors.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </form>

        {/* Feature Importances & Village Predictions */}
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-800 bg-[#091426] p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <Cpu className="h-4 w-4 text-cyan-400" /> ML Model Feature Importance (%)
            </h3>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={importanceData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis type="number" stroke="#94a3b8" fontSize={11} />
                  <YAxis dataKey="feature" type="category" stroke="#cbd5e1" fontSize={11} width={130} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f203c', borderColor: '#1e3a5f', color: '#fff' }}
                  />
                  <Bar dataKey="importance" name="Importance %" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#091426] p-5">
            <h3 className="mb-3 text-sm font-semibold text-white">Active Village ML Forecasts</h3>
            <div className="space-y-2.5">
              {villages.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#060f1e] px-3 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">{v.name}</div>
                    <div className="text-slate-400">
                      Rain {v.rainfall_mm.toFixed(0)}mm · River {v.water_level_m.toFixed(1)}m · Score{' '}
                      {v.risk_score.toFixed(1)}
                    </div>
                  </div>
                  <div className="text-right">
                    <RiskBadge level={v.risk_level} />
                    <div className="mt-1 text-[11px] text-cyan-300">{v.confidence.toFixed(1)}% conf.</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface DigitalTwinProps {
  villages: Village[];
  onUpdateVillage: (
    updates: { village_id: string; rainfall_mm: number; water_level_m: number }[]
  ) => Promise<void>;
  busy: boolean;
}

export const DigitalTwinSection: React.FC<DigitalTwinProps> = ({
  villages,
  onUpdateVillage,
  busy,
}) => {
  const [selectedId, setSelectedId] = useState<string>(villages[0]?.id || 'village_a');
  const activeVillage = villages.find((v) => v.id === selectedId) || villages[0];

  const [simRain, setSimRain] = useState<number>(activeVillage?.rainfall_mm || 198);
  const [simWater, setSimWater] = useState<number>(activeVillage?.water_level_m || 8.2);

  const handleSelectVillage = (vid: string) => {
    setSelectedId(vid);
    const v = villages.find((item) => item.id === vid);
    if (v) {
      setSimRain(v.rainfall_mm);
      setSimWater(v.water_level_m);
    }
  };

  // Live preview object combining village metadata with slider values
  const previewVillage: Village | undefined = activeVillage
    ? {
        ...activeVillage,
        rainfall_mm: simRain,
        water_level_m: simWater,
        risk_level:
          simWater >= 8.0 || simRain >= 220
            ? 'Critical'
            : simWater >= 6.4 || simRain >= 150
            ? 'High'
            : simWater >= 4.8 || simRain >= 85
            ? 'Moderate'
            : 'Low',
      }
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#091426] p-4">
        <div>
          <h2 className="text-base font-semibold text-white">Digital Twin Village Environment</h2>
          <p className="text-xs text-slate-400">
            Interactive terrain model showing river channel rise, vulnerable lowland homes, roads submerging, and
            upland shelters.
          </p>
        </div>
        <div className="flex gap-2">
          {villages.map((v) => (
            <button
              key={v.id}
              onClick={() => handleSelectVillage(v.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                v.id === selectedId
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-[#060f1e] text-slate-300 hover:border-slate-600'
              }`}
            >
              {v.name.split(' - ')[0]}
            </button>
          ))}
        </div>
      </div>

      {previewVillage && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <DigitalTwinCanvas village={previewVillage} />
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#091426] p-4 space-y-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Sliders className="h-4 w-4 text-cyan-400" /> Digital Twin Controls
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between text-slate-300">
                  <span>Rainfall Intensity</span>
                  <span className="font-semibold text-cyan-300">{simRain.toFixed(0)} mm</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={320}
                  step={5}
                  value={simRain}
                  onChange={(e) => setSimRain(Number(e.target.value))}
                  className="mt-1.5 w-full accent-cyan-400"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-300">
                  <span>River Water Level</span>
                  <span className="font-semibold text-blue-300">{simWater.toFixed(1)} m</span>
                </div>
                <input
                  type="range"
                  min={1.0}
                  max={11.5}
                  step={0.1}
                  value={simWater}
                  onChange={(e) => setSimWater(Number(e.target.value))}
                  className="mt-1.5 w-full accent-blue-500"
                />
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#060f1e] p-3 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Lowland Causeway:</span>
                <span className={simWater >= 6.4 ? 'text-red-400 font-semibold' : 'text-emerald-400'}>
                  {simWater >= 6.4 ? 'SUBMERGED' : 'PASSABLE'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Vulnerable Homes:</span>
                <span className={simWater >= 6.4 ? 'text-red-400 font-semibold' : 'text-slate-200'}>
                  {simWater >= 6.4 ? 'Evacuation Required' : 'Dry'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Upland Shelter Access:</span>
                <span className="text-emerald-400 font-semibold">Open ({activeVillage.shelters_available} camps)</span>
              </div>
            </div>

            <button
              disabled={busy}
              onClick={() =>
                onUpdateVillage([
                  {
                    village_id: previewVillage.id,
                    rainfall_mm: simRain,
                    water_level_m: simWater,
                  },
                ])
              }
              className="w-full rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              Commit Twin State to AI Mesh
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
