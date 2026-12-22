export interface GuideEntry {
  id: string;
  title: string;
  summary: string;
  paragraphs: string[];
  keyRule?: string;
}

export interface GuideCategory {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  gatedBySoloBuild?: boolean;
  entries: GuideEntry[];
}

export const GUIDE_CATEGORIES: GuideCategory[] = [
  {
    id: 'profession',
    number: 1,
    title: 'The Builder Profession',
    subtitle: 'Workbenches, job sites, and claiming',
    entries: [
      {
        id: 'what-is-builder',
        title: 'What a Builder Villager Is',
        summary: 'A dedicated construction villager with its own inventory and AI — no trading screen needed.',
        paragraphs: [
          'A Builder is a standalone villager profession bound to a custom Builder’s Workbench job-site block. Like a Farmer claiming a composter, any unemployed villager near an unclaimed workbench can become a Builder automatically.',
          'Builders do not use emerald trading pages. Their entire interface is the unified build-order GUI used to choose blueprints, deposit materials, and launch block-by-block construction.',
        ],
        keyRule: 'One villager per Builder’s Workbench (POI max-claimants = 1).',
      },
      {
        id: 'workbench-block',
        title: 'The Builder’s Workbench',
        summary: 'How to place and claim the job-site block.',
        paragraphs: [
          'Place the Builder’s Workbench on flat ground within a village. Once registered as a Point of Interest (POI), the nearest eligible unemployed villager walks over and adopts the Builder skin and toolbelt.',
          'Placing your first Builder’s Workbench — or assigning the profession for the first time — automatically grants this Builder Guide Book. A simple crafting recipe also lets you replace it if lost.',
        ],
      },
    ],
  },
  {
    id: 'materials',
    number: 2,
    title: 'Giving a Builder Materials',
    subtitle: 'Inventory, deposit slots, and surplus handling',
    entries: [
      {
        id: 'deposit-slot',
        title: 'Deposit Slot Only (No Item Dropping)',
        summary: 'All materials enter through the GUI deposit slot.',
        paragraphs: [
          'Right-clicking a Builder always opens its build-order GUI. There is deliberately no raw right-click "hand over item" shortcut, preventing accidental deposits while opening the interface.',
          'Each Builder carries its own persistent NBT-backed inventory. Materials are never pulled remotely from the player’s inventory or nearby chests.',
        ],
        keyRule: 'Right-click always opens the GUI; items move only through the Deposit Slot.',
      },
      {
        id: 'excess-materials',
        title: 'Excess & Unneeded Material Rules',
        summary: 'Why the checklist caps at 100% and rejects unrelated items.',
        paragraphs: [
          'If you try to deposit an item that the selected blueprint does not need at all, the deposit is rejected and the item stays in your cursor or inventory.',
          'If you deposit more of a required item than the build needs, the deposit is allowed — the surplus simply remains inside the Builder’s inventory for your next job, while the live checklist stays capped at 100%.',
        ],
      },
    ],
  },
  {
    id: 'commanding',
    number: 3,
    title: 'Commanding a Build',
    subtitle: 'Single-screen build-order workflow',
    entries: [
      {
        id: 'blueprint-and-location',
        title: 'Blueprint, Coordinates & Rotation',
        summary: 'Picking a structure and setting N / E / S / W facing.',
        paragraphs: [
          'The unified GUI walks through every step on one screen: pick a blueprint first (grouped by Housing, Farms, or Utility), then enter X / Z coordinates (Y auto-detects ground height) or press "Use My Position."',
          'Facing is locked to four cardinal directions (N, E, S, W). Both the validation footprint check and the final placement code call one shared rotation helper so width and length swaps never disagree.',
        ],
      },
      {
        id: 'check-location',
        title: 'Check Location & Common Rejections',
        summary: 'Three ordered checks before Start can unlock.',
        paragraphs: [
          'Pressing Check Location validates: (1) Range Check — target must lie within max distance of the Builder or Leader; (2) Footprint Check — flat, unobstructed terrain for the rotation-adjusted bounding box; (3) Reservation Overlap — rejects if any active build already claims that volume.',
        ],
        keyRule: 'Reservations are added only when Start is pressed, never on Check Location.',
      },
      {
        id: 'cancel-action',
        title: 'What Cancel Does',
        summary: 'Safe exit at every step prior to Start.',
        paragraphs: [
          'Pressing Cancel before Start refunds all deposited materials back to the player (dropping extras at your feet if your inventory is full), releases any draft assignment, and clears your lock so another player can interact with the Builder.',
        ],
      },
    ],
  },
  {
    id: 'gamemodes',
    number: 4,
    title: 'Creative vs. Survival',
    subtitle: 'Checklist rules across game modes',
    entries: [
      {
        id: 'mode-differences',
        title: 'Checklist Bypass vs. Required Stock',
        summary: 'Identical location checks; different material requirements.',
        paragraphs: [
          'In Survival mode, every required material row on the checklist must reach 100% before the Start button unlocks. Start reserves those quantities and consumes them incrementally as each block is placed.',
          'In Creative mode, the material checklist is skipped entirely. Once Check Location passes, Start unlocks immediately and construction proceeds without draining items.',
        ],
      },
    ],
  },
  {
    id: 'in-progress',
    number: 5,
    title: 'While a Build Is in Progress',
    subtitle: 'Tick-batched placement, obstructions, and death rules',
    entries: [
      {
        id: 'progressive-building',
        title: 'Gradual Tick-Batched Placement',
        summary: 'Builds rise block by block to prevent server lag spikes.',
        paragraphs: [
          'After Start is pressed, the Builder walks to the site and places a fixed small batch of blocks per game tick rather than stamping the whole structure at once.',
          'Farm blueprints run a special post-placement validator immediately after completion: verifying every farmland block has nearby water hydration and normalizing crops to initial growth stage 0.',
        ],
      },
      {
        id: 'blocked-and-death',
        title: 'Interruptions, Obstructions & Death',
        summary: 'Explicit states keep the Builder from freezing forever.',
        paragraphs: [
          'The Build AI follows an explicit state machine: Traveling → Building → Blocked → Retrying → Complete (or Abandoned if retry limits are exceeded). An obstructed Builder will pause and retry before giving up.',
          'If a solo Builder dies mid-build, the partial structure stays as-is, all unconsumed reserved materials drop at its death location, and the location reservation is released immediately.',
        ],
      },
    ],
  },
  {
    id: 'leaders',
    number: 6,
    title: 'Leaders & Crews',
    subtitle: 'Foreman’s Desk, persistent rosters, and parallel zone splitting',
    gatedBySoloBuild: true,
    entries: [
      {
        id: 'leader-vs-builder',
        title: 'What a Leader Is & the Foreman’s Desk',
        summary: 'A separate foreman profession that manages linked Builders.',
        paragraphs: [
          'A Leader (Foreman) is its own villager profession tied to the Foreman’s Desk job-site block. Unlike a Builder, a Leader never swings tools itself — it holds the unified build-order GUI, the reserved material pool, and a persistent roster of Builders.',
          'Regular Builders can still be commanded solo the classic way. The Leader system is purely additive.',
        ],
      },
      {
        id: 'roster-management',
        title: 'Recruiting, Exclusivity, Roster Cap & Dismiss',
        summary: 'Permanent two-way UUID links persisted in entity NBT.',
        paragraphs: [
          'Use "Recruit Builder" inside the Leader’s GUI and click an eligible Builder to form a permanent two-way link (Leader stores Builder UUIDs; Builder stores its Leader UUID). Each Leader can hold up to 8 Builders.',
          'Links are exclusive: a Builder can only serve one Leader at a time. Recruiting someone already linked elsewhere fails with "Already working for another foreman." Use Dismiss in the roster list to unlink cleanly without harming either villager.',
        ],
        keyRule: 'Roster cap is 8 Builders — independent of any blueprint’s recommended worker count.',
      },
      {
        id: 'tiers-and-dispatch',
        title: 'Blueprint Tiers & "Report to Site"',
        summary: 'Static lookup table and closest-first pathfinding.',
        paragraphs: [
          'Every blueprint has a hand-tuned tier mapped through a fixed table: Small → 1 worker, Medium → 3 workers, Large → 6 workers. The Leader GUI displays this count immediately as a suggestion, never a blocking requirement.',
          'On Start, the Leader filters its roster to idle linked Builders, sorts them closest-first to the build site, and issues a "report to site" order. Builders walk using normal pathfinding (no teleportation). Any worker that is busy, out of travel range, or in an unloaded chunk is simply skipped without blocking the job.',
        ],
      },
      {
        id: 'zone-splitting-and-death',
        title: 'Zone Splitting, Pooled Materials & Death Rules',
        summary: 'Reuses 100% of solo build logic in parallel strips.',
        paragraphs: [
          'Once responding workers (N) are chosen, the rotation-adjusted bounding box is cut along its longest horizontal axis into N roughly equal zones. Each arriving worker builds only its own zone while drawing materials from the Leader’s single reserved stock.',
          'If a worker dies mid-build, its zone remains partial and its link is cleared; completion triggers once all remaining living-worker zones finish. If the Leader dies mid-build, the group build freezes in place, reserved unconsumed items drop at the Leader’s death location, and every linked Builder becomes ownerless.',
        ],
      },
    ],
  },
];

export const KNOWN_FLAWS_TABLE = [
  { id: 1, flaw: '"Use My Position" could grab a location far from the Builder.', fix: 'Max-distance cap enforced server-side against the entity.' },
  { id: 2, flaw: 'Right-click used for both opening GUI and depositing items.', fix: 'Right-click always opens GUI; deposits happen only through the GUI slot.' },
  { id: 3, flaw: 'Two Builders could be assigned overlapping build locations.', fix: 'Active reservation table blocks overlapping orders at Check Location.' },
  { id: 4, flaw: 'No defined behavior if a Builder is destroyed mid-build.', fix: 'Partial structure stays; unconsumed reserved items drop; reservation releases.' },
  { id: 5, flaw: 'No ownership rule for multiplayer servers.', fix: 'Assigned player UUID locks editing; others see read-only status.' },
  { id: 6, flaw: 'Checklist display could exceed 100% when over-depositing.', fix: 'Checklist always displays capped at required; surplus remains in inventory.' },
  { id: 7, flaw: 'Rotation (N/E/S/W) validated against unrotated footprint.', fix: 'Single shared axis-swap helper used by validation and placement.' },
  { id: 8, flaw: 'No way to back out before starting a build.', fix: 'Cancel button available at every stage before Start; refunds and releases.' },
];

export const BUILD_ORDER_STEPS = [
  'Blueprint / constructable registry (Section 4) — every other system reads from this.',
  'Builder profession, job-site block, and inventory (Sections 2–3).',
  'Location validation (Section 6) — rotation-aware footprint, range cap, reservation table.',
  'Unified build-order GUI (Section 5).',
  'Build AI (Section 7) — tick-batched placement, explicit state machine, incremental materials.',
  'Wire edge cases (Sections 10–11) — death mid-build, cancel flow, multiplayer lock.',
  'Farm post-placement validator (Section 8) tested against Wheat Farmstead.',
  'End-to-end test with one simple blueprint (Small House) before expanding.',
  'Expand blueprint registry with additional structures across categories.',
  'Leader & crew system (Section 13) — Foreman’s Desk, roster, report-to-site, zone split.',
  'In-game Builder guide book (Section 14) authored once behaviors stabilize.',
];
