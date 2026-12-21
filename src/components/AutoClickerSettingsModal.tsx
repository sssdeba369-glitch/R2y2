import React, { useState } from 'react';
import { Check, FolderOpen, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  AutoClickerSettings,
  SavedAutoClickerConfig,
  StopCondition,
} from '../types/workspace';

interface AutoClickerSettingsModalProps {
  settings: AutoClickerSettings;
  savedConfigs: SavedAutoClickerConfig[];
  onSaveSettings: (next: AutoClickerSettings) => void;
  onSaveAsNewConfig: (name: string, next: AutoClickerSettings) => void;
  onLoadConfig: (config: SavedAutoClickerConfig) => void;
  onDeleteConfig: (id: string) => void;
  onClose: () => void;
}

export function formatHms(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export const AutoClickerSettingsModal: React.FC<AutoClickerSettingsModalProps> = ({
  settings,
  savedConfigs,
  onSaveSettings,
  onSaveAsNewConfig,
  onLoadConfig,
  onDeleteConfig,
  onClose,
}) => {
  const [configName, setConfigName] = useState(settings.configName);
  const [editingName, setEditingName] = useState(false);
  const [stopCondition, setStopCondition] = useState<StopCondition>(settings.stopCondition);
  const [durationSeconds, setDurationSeconds] = useState(settings.durationSeconds);
  const [editingTime, setEditingTime] = useState(false);
  const [hoursDraft, setHoursDraft] = useState(
    String(Math.floor(settings.durationSeconds / 3600)),
  );
  const [minsDraft, setMinsDraft] = useState(
    String(Math.floor((settings.durationSeconds % 3600) / 60)),
  );
  const [secsDraft, setSecsDraft] = useState(String(settings.durationSeconds % 60));
  const [cyclesDraft, setCyclesDraft] = useState(String(settings.maxCycles));
  const [antiDetection, setAntiDetection] = useState(settings.antiDetection);
  const [showLoadList, setShowLoadList] = useState(false);

  const commitTimeDraft = (hStr: string, mStr: string, sStr: string) => {
    const h = Math.max(0, Math.min(23, parseInt(hStr || '0', 10) || 0));
    const m = Math.max(0, Math.min(59, parseInt(mStr || '0', 10) || 0));
    const s = Math.max(0, Math.min(59, parseInt(sStr || '0', 10) || 0));
    const total = Math.max(1, h * 3600 + m * 60 + s);
    setDurationSeconds(total);
    return total;
  };

  const buildNextSettings = (): AutoClickerSettings => {
    const totalSec = editingTime
      ? commitTimeDraft(hoursDraft, minsDraft, secsDraft)
      : durationSeconds;
    const parsedCycles = Math.max(1, parseInt(cyclesDraft || '10', 10) || 10);
    return {
      configId: settings.configId,
      configName: configName.trim() || 'Config 0',
      stopCondition,
      durationSeconds: totalSec,
      maxCycles: parsedCycles,
      antiDetection,
    };
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(buildNextSettings());
    onClose();
  };

  return (
    <div
      data-r2y2-autoclicker="true"
      data-r2y2-ignore-find="true"
      data-r2y2-no-ptr="true"
      className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[380px] bg-[#2a2934] text-zinc-100 rounded-2xl shadow-2xl border border-white/15 p-5"
      >
        {/* Top Config Name + Rename + LOAD CONFIGURATION */}
        <div className="space-y-3 pb-4 border-b border-white/15">
          <div className="flex items-center justify-between gap-2">
            {editingName ? (
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <input
                  type="text"
                  value={configName}
                  onChange={(e) => setConfigName(e.target.value)}
                  onBlur={() => setEditingName(false)}
                  autoFocus
                  className="flex-1 min-w-0 bg-transparent border-b border-sky-400 text-sm font-semibold text-sky-300 py-0.5 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setEditingName(false)}
                  className="text-sky-400 hover:text-white"
                  aria-label="Confirm config name"
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <span className="text-sm font-semibold text-sky-300 truncate">
                {configName}
              </span>
            )}

            <button
              type="button"
              onClick={() => setEditingName(true)}
              className="w-7 h-7 rounded-full flex items-center justify-center text-zinc-300 hover:bg-white/10 hover:text-white transition-colors shrink-0"
              aria-label="Rename configuration"
              title="Rename configuration"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setShowLoadList((prev) => !prev)}
              className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-rose-400 text-[11px] font-bold tracking-wide inline-flex items-center gap-1.5 transition-colors"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              LOAD CONFIGURATION
            </button>
            <button
              type="button"
              onClick={() => {
                const next = buildNextSettings();
                const newName = `Config ${savedConfigs.length}`;
                onSaveAsNewConfig(newName, next);
                setConfigName(newName);
              }}
              className="px-2.5 py-2 rounded-lg bg-[#9333ea]/25 hover:bg-[#9333ea]/40 border border-[#c084fc]/35 text-[#e9d5ff] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
              title="Save current targets and settings as a new preset"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Save New</span>
            </button>
          </div>

          {showLoadList && (
            <div className="mt-2 rounded-xl bg-[#1b1a22] border border-white/10 p-2 space-y-1 max-h-44 overflow-y-auto">
              <div className="flex items-center justify-between px-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                <span>Saved Presets ({savedConfigs.length})</span>
                <button
                  type="button"
                  onClick={() => setShowLoadList(false)}
                  aria-label="Close preset list"
                  className="hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              {savedConfigs.length === 0 ? (
                <p className="text-[11px] text-zinc-400 px-2 py-2 text-center">
                  No saved presets yet. Tap &ldquo;Save New&rdquo; to store one.
                </p>
              ) : (
                savedConfigs.map((cfg) => (
                  <div
                    key={cfg.id}
                    className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-white/5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onLoadConfig(cfg);
                        setConfigName(cfg.name);
                        setStopCondition(cfg.stopCondition);
                        setDurationSeconds(cfg.durationSeconds);
                        setHoursDraft(String(Math.floor(cfg.durationSeconds / 3600)));
                        setMinsDraft(
                          String(Math.floor((cfg.durationSeconds % 3600) / 60)),
                        );
                        setSecsDraft(String(cfg.durationSeconds % 60));
                        setCyclesDraft(String(cfg.maxCycles));
                        setAntiDetection(cfg.antiDetection);
                        setShowLoadList(false);
                      }}
                      className="flex-1 text-left text-xs text-zinc-100 truncate"
                    >
                      <span className="font-semibold text-sky-300">{cfg.name}</span>
                      <span className="text-zinc-400 ml-1.5 text-[11px]">
                        | {cfg.steps.length} step{cfg.steps.length === 1 ? '' : 's'} |{' '}
                        {cfg.stopCondition === 'cycles'
                          ? `${cfg.maxCycles} cycles`
                          : cfg.stopCondition === 'time'
                            ? formatHms(cfg.durationSeconds)
                            : 'Indefinite'}
                      </span>
                    </button>
                    {savedConfigs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteConfig(cfg.id)}
                        className="p-1 text-zinc-400 hover:text-rose-400"
                        aria-label={`Delete ${cfg.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Stop after Section */}
        <div className="py-4 border-b border-white/15 space-y-3">
          <div>
            <h3 className="text-base font-bold text-white leading-tight">Stop after</h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Choose a condition to stop automatically
            </p>
          </div>

          <button
            type="button"
            onClick={() => setStopCondition('indefinite')}
            className="w-full flex items-center gap-3 text-left py-1"
          >
            <span
              className={`w-4.5 h-4.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                stopCondition === 'indefinite' ? 'border-rose-400' : 'border-zinc-400'
              }`}
            >
              {stopCondition === 'indefinite' && (
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
              )}
            </span>
            <span className="text-xs font-medium text-zinc-100">Run indefinitely</span>
          </button>

          <div className="space-y-2">
            <div className="flex items-center gap-3 py-1">
              <button
                type="button"
                onClick={() => {
                  setStopCondition('time');
                  setEditingTime((prev) => !prev);
                }}
                className="flex items-center gap-3 text-left"
              >
                <span
                  className={`w-4.5 h-4.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    stopCondition === 'time' ? 'border-rose-400' : 'border-zinc-400'
                  }`}
                >
                  {stopCondition === 'time' && (
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                  )}
                </span>
                <span className="text-xs font-medium text-zinc-100">Amount of time:</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStopCondition('time');
                  setEditingTime((prev) => !prev);
                }}
                className="text-xs font-semibold text-sky-300 hover:underline tabular-nums"
              >
                {formatHms(durationSeconds)}
              </button>
            </div>

            {stopCondition === 'time' && editingTime && (
              <div className="ml-7 flex items-center gap-2 bg-[#1b1a22] border border-white/10 rounded-xl px-3 py-2">
                <div className="flex flex-col items-center">
                  <span className="text-[10px] text-zinc-400">HH</span>
                  <input
                    type="number"
                    min={0}
                    max={23}
                    value={hoursDraft}
                    onChange={(e) => {
                      setHoursDraft(e.target.value);
                      commitTimeDraft(e.target.value, minsDraft, secsDraft);
                    }}
                    className="w-11 bg-transparent border-b border-zinc-400 text-center text-sm text-white tabular-nums focus:outline-none focus:border-sky-400"
                  />
                </div>
                <span className="text-zinc-400 font-bold mt-3">:</span>
                <div className="flex flex-col items-center">
                  <span className="text-[10px] text-zinc-400">MM</span>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={minsDraft}
                    onChange={(e) => {
                      setMinsDraft(e.target.value);
                      commitTimeDraft(hoursDraft, e.target.value, secsDraft);
                    }}
                    className="w-11 bg-transparent border-b border-zinc-400 text-center text-sm text-white tabular-nums focus:outline-none focus:border-sky-400"
                  />
                </div>
                <span className="text-zinc-400 font-bold mt-3">:</span>
                <div className="flex flex-col items-center">
                  <span className="text-[10px] text-zinc-400">SS</span>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={secsDraft}
                    onChange={(e) => {
                      setSecsDraft(e.target.value);
                      commitTimeDraft(hoursDraft, minsDraft, e.target.value);
                    }}
                    className="w-11 bg-transparent border-b border-zinc-400 text-center text-sm text-white tabular-nums focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 py-1">
            <button
              type="button"
              onClick={() => setStopCondition('cycles')}
              className="flex items-center gap-3 text-left"
            >
              <span
                className={`w-4.5 h-4.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                  stopCondition === 'cycles' ? 'border-rose-400' : 'border-zinc-400'
                }`}
              >
                {stopCondition === 'cycles' && (
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                )}
              </span>
              <span className="text-xs font-medium text-zinc-100">Number of cycles:</span>
            </button>

            <input
              type="number"
              min={1}
              max={99999}
              value={cyclesDraft}
              onFocus={() => setStopCondition('cycles')}
              onChange={(e) => {
                setStopCondition('cycles');
                setCyclesDraft(e.target.value);
              }}
              aria-label="Number of cycles"
              className="w-20 bg-transparent border-b border-zinc-400 focus:border-rose-400 text-center text-xs font-semibold text-white py-0.5 focus:outline-none tabular-nums"
            />
          </div>
        </div>

        {/* Anti-detection Checkbox */}
        <div className="py-3.5 border-b border-white/15">
          <button
            type="button"
            onClick={() => setAntiDetection((a) => !a)}
            className="w-full flex items-center justify-between gap-3 text-left"
          >
            <span className="flex items-center gap-3">
              <span
                className={`w-4.5 h-4.5 rounded-[4px] border-2 flex items-center justify-center shrink-0 transition-colors ${
                  antiDetection
                    ? 'bg-rose-500 border-rose-500 text-white'
                    : 'border-zinc-400 bg-transparent'
                }`}
              >
                {antiDetection && <Check className="w-3 h-3 stroke-[3]" />}
              </span>
              <span className="text-xs font-medium text-zinc-100">Anti-detection</span>
            </span>
            <span className="text-[10px] text-zinc-400">±10% delay &amp; jitter</span>
          </button>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-4 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-bold tracking-wider text-zinc-300 hover:text-white px-2 py-1 transition-colors"
          >
            CANCEL
          </button>
          <button
            type="submit"
            className="text-xs font-bold tracking-wider text-rose-400 hover:text-rose-300 px-2 py-1 transition-colors"
          >
            SAVE
          </button>
        </div>
      </form>
    </div>
  );
};
