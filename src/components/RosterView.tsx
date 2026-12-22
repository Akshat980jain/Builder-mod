import { useState } from 'react';
import { UserMinus, UserPlus } from 'lucide-react';
import { ROSTER_CAP, TIER_RECOMMENDED_WORKERS } from '../sim/blueprints';
import { SimulationState } from '../sim/types';

interface RosterViewProps {
  simState: SimulationState;
  onRecruit: (leaderId: string, builderId: string) => string | null;
  onDismiss: (leaderId: string, builderId: string) => void;
  onToggleChunkLoaded: (builderId: string) => void;
  onToggleBusy: (builderId: string) => void;
}

export function RosterView({
  simState,
  onRecruit,
  onDismiss,
  onToggleChunkLoaded,
  onToggleBusy,
}: RosterViewProps) {
  const [selectedLeaderId, setSelectedLeaderId] = useState(simState.leaders[0]?.uuid ?? '');
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);

  const activeLeader =
    simState.leaders.find((l) => l.uuid === selectedLeaderId) ?? simState.leaders[0];

  const handleRecruit = (builderId: string) => {
    const err = onRecruit(activeLeader.uuid, builderId);
    if (err) {
      setFeedback({ kind: 'error', text: err });
    } else {
      const b = simState.builders.find((x) => x.uuid === builderId);
      setFeedback({ kind: 'ok', text: `Linked ${b?.name ?? 'Builder'} to ${activeLeader.name}.` });
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      {/* Intro Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#DDD6C8] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-mono-num text-[#59615C]">
            Section 13 · Two-Way Entity UUID Roster · Cap {ROSTER_CAP} Builders per Leader
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#1F2421]">
            Leaders & Crew Roster
          </h1>
          <p className="text-sm text-[#59615C] max-w-2xl">
            Manage permanent Builder-to-Leader links, test exclusivity rejections against Foreman Marta,
            or mark workers as unloaded or busy to verify closest-first dispatch skipping.
          </p>
        </div>

        {/* Leader Switcher */}
        <div className="flex items-center gap-1 p-1 bg-[#EBE6DA] rounded-lg shrink-0">
          {simState.leaders.map((leader) => (
            <button
              key={leader.uuid}
              type="button"
              onClick={() => {
                setSelectedLeaderId(leader.uuid);
                setFeedback(null);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                leader.uuid === activeLeader.uuid
                  ? 'bg-white text-[#1F2421] shadow-sm'
                  : 'text-[#59615C] hover:text-[#1F2421]'
              }`}
            >
              {leader.name} ({leader.roster.length}/{ROSTER_CAP})
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-md border text-sm ${
            feedback.kind === 'error'
              ? 'border-[#A33830]/35 bg-[#FBF0EF] text-[#7A2721]'
              : 'border-[#2A684C]/35 bg-[#EEF5F1] text-[#1F4E39]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Tier Lookup Reference Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border border-[#DDD6C8] rounded-lg bg-white p-5">
        {(['Small', 'Medium', 'Large'] as const).map((tier) => (
          <div key={tier} className="flex items-baseline justify-between border-b sm:border-b-0 sm:border-r last:border-0 border-[#EBE6DA] pb-3 sm:pb-0 sm:pr-4 last:pr-0">
            <div>
              <p className="font-display font-semibold text-base text-[#1F2421]">{tier} Blueprints</p>
              <p className="text-xs text-[#59615C]">Fixed static lookup</p>
            </div>
            <span className="font-mono-num text-xl font-semibold text-[#1D5F9C]">
              {TIER_RECOMMENDED_WORKERS[tier]} {TIER_RECOMMENDED_WORKERS[tier] === 1 ? 'worker' : 'workers'}
            </span>
          </div>
        ))}
      </div>

      {/* Persistent Builder Entity Ledger */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-[#1F2421]">
          Village Builders ({simState.builders.length})
        </h2>

        <div className="overflow-x-auto bg-white border border-[#DDD6C8] rounded-lg">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#DDD6C8] bg-[#FAF8F4] text-xs font-semibold text-[#59615C]">
                <th className="py-3 px-4">Builder</th>
                <th className="py-3 px-4">Linked Leader</th>
                <th className="py-3 px-4">Position</th>
                <th className="py-3 px-4">AI State</th>
                <th className="py-3 px-4">Simulation Flags</th>
                <th className="py-3 px-4 text-right">Roster Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBE6DA]">
              {simState.builders.map((b) => {
                const owner = simState.leaders.find((l) => l.uuid === b.linkedLeaderId);
                const isOnActive = b.linkedLeaderId === activeLeader.uuid;
                const isOnOther = b.linkedLeaderId !== null && !isOnActive;

                return (
                  <tr key={b.uuid} className="hover:bg-[#FAF8F4]/70">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#1F2421]">{b.name}</p>
                      <p className="text-[11px] font-mono-num text-[#59615C]">{b.uuid}</p>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {owner ? (
                        <span className={isOnActive ? 'text-[#1D5F9C] font-semibold' : 'text-[#A85D17] font-semibold'}>
                          {owner.name}
                        </span>
                      ) : (
                        <span className="text-[#59615C]">Unlinked (Independent)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono-num text-xs text-[#59615C]">
                      {b.position.x.toFixed(1)}, {b.position.z.toFixed(1)}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium">
                      {!b.alive ? (
                        <span className="text-[#A33830]">Destroyed</span>
                      ) : b.busyLabel ? (
                        <span className="text-[#A85D17]">Busy ({b.busyLabel})</span>
                      ) : (
                        <span className="text-[#1F2421]">{b.buildState}</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!b.alive}
                          onClick={() => onToggleChunkLoaded(b.uuid)}
                          className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap disabled:opacity-40 ${
                            b.chunkLoaded
                              ? 'border-[#DDD6C8] bg-[#FAF8F4] text-[#2A684C]'
                              : 'border-[#A33830]/35 bg-[#FBF0EF] text-[#7A2721]'
                          }`}
                        >
                          {b.chunkLoaded ? 'Chunk Loaded' : 'Unloaded'}
                        </button>
                        <button
                          type="button"
                          disabled={!b.alive}
                          onClick={() => onToggleBusy(b.uuid)}
                          className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap disabled:opacity-40 ${
                            b.busyLabel
                              ? 'border-[#A85D17]/40 bg-[#FAF1E4] text-[#6E3C0D]'
                              : 'border-[#DDD6C8] bg-[#FAF8F4] text-[#59615C]'
                          }`}
                        >
                          {b.busyLabel ? 'Set Idle' : 'Set Busy'}
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {isOnActive ? (
                        <button
                          type="button"
                          disabled={!b.alive}
                          onClick={() => onDismiss(activeLeader.uuid, b.uuid)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md border border-[#DDD6C8] bg-white hover:bg-[#EBE6DA] text-[#1F2421] whitespace-nowrap disabled:opacity-40"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          Dismiss
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!b.alive || !activeLeader.alive}
                          onClick={() => handleRecruit(b.uuid)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md border whitespace-nowrap disabled:opacity-40 ${
                            isOnOther
                              ? 'border-[#A85D17]/40 bg-[#FAF1E4] text-[#6E3C0D] hover:bg-[#F3E4CE]'
                              : 'border-[#1D5F9C] bg-[#1D5F9C] text-white hover:bg-[#174C7D]'
                          }`}
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          {isOnOther ? 'Test Recruit' : 'Recruit'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Active Reservations & Recent Activity Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-[#DDD6C8] rounded-lg p-5 space-y-3">
          <h3 className="font-display text-base font-semibold text-[#1F2421]">
            Active Location Reservations ({simState.reservations.length})
          </h3>
          {simState.reservations.length === 0 ? (
            <p className="text-xs text-[#59615C] py-4">
              No active build reservations. Reservations are added only when Start is pressed — never during Check Location.
            </p>
          ) : (
            <div className="divide-y divide-[#EBE6DA] text-xs">
              {simState.reservations.map((r) => (
                <div key={r.orderId} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#1F2421]">{r.blueprintName}</p>
                    <p className="text-[#59615C]">{r.ownerName}</p>
                  </div>
                  <span className="font-mono-num text-[#59615C]">
                    X:{r.box.minX}..{r.box.maxX} · Z:{r.box.minZ}..{r.box.maxZ}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-[#DDD6C8] rounded-lg p-5 space-y-3">
          <h3 className="font-display text-base font-semibold text-[#1F2421]">
            Simulation Event Log
          </h3>
          <div className="max-h-56 overflow-y-auto divide-y divide-[#EBE6DA] text-xs">
            {simState.logs.map((entry) => (
              <div key={entry.id} className="py-2 flex items-start gap-2.5">
                <span className="font-mono-num text-[#59615C] shrink-0">{entry.timestamp}</span>
                <span
                  className={
                    entry.kind === 'error'
                      ? 'text-[#A33830]'
                      : entry.kind === 'warning'
                      ? 'text-[#A85D17]'
                      : entry.kind === 'success'
                      ? 'text-[#2A684C]'
                      : 'text-[#1F2421]'
                  }
                >
                  {entry.message}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
