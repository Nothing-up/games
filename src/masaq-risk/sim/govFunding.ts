/**
 * Interactive "Canberra AI Funding Pitch" mini-game for Masaq's Reach — Sovereign Australia.
 * Teaches players how to access real Australian Government funding for sovereign AI & clean compute:
 *   1. National Reconstruction Fund (NRF · Critical Technologies — A$1B / A$15B co-investment)
 *   2. CEFC & ARENA Clean Compute Fund (Rewiring the Nation A$20B — green concessional debt & grants)
 *   3. Future Made in Australia (FMIA — A$22.7B/10yr National Interest Framework & tax incentives)
 *   4. R&D Tax Incentive (43.5% refundable offset) + NCRIS / CRC Shared Compute Grants
 *
 * Pure TypeScript with zero DOM or Node dependencies — fully deterministic & unit-testable.
 */
import type { AustraliaState, GovProgramId, WorldState } from './types.ts';

export type DossierCardId =
  | 'matched_super'
  | 'clean_ppa_bess'
  | 'sovereign_ip_shield'
  | 'csiro_uni_crc'
  | 'community_benefit'
  | 'rdti_open_efficiency'
  | 'trap_us_api_resell'
  | 'trap_coal_baseload';

export interface DossierCardSpec {
  id: DossierCardId;
  title: string;
  short: string;
  costPts: number;
  isTrap?: boolean;
  summary: string;
  /** Per-program readiness score delta (can be negative for traps). */
  scores: Record<GovProgramId, number>;
  /** Optional live-world synergy bonus if Australia has already achieved a state milestone. */
  synergyLabel?: string;
  synergyBonus?: (state: WorldState) => number;
  trapReason?: string;
}

export interface PanelQuestionChoice {
  id: 'a' | 'b' | 'c';
  label: string;
  readinessDelta: number;
  bonusBudgetB: number;
  feedback: string;
}

export interface PanelQuestionSpec {
  prompt: string;
  choices: PanelQuestionChoice[];
}

export interface GovProgramSpec {
  id: GovProgramId;
  short: string;
  name: string;
  agency: string;
  instrument: string;
  envelope: string;
  portraitKey: 'policy_super' | 'policy_scope2' | 'leader_pocock' | 'edith';
  panelChair: string;
  panelRole: string;
  eyebrow: string;
  openingQuote: string;
  threshold: number;
  baseBudgetB: number;
  /** Extra non-budget sovereign rewards granted on approval. */
  bonusUsDepDrop: number;
  bonusGridStability: number;
  bonusCorpus: number;
  bonusTflopsPerW: number;
  /** Real-world how-to-apply steps shown inside the modal. */
  howToApply: string[];
  officialUrl: string;
  officialLabel: string;
  question: PanelQuestionSpec;
}

export interface GovFundingSession {
  programId: GovProgramId;
  selectedCards: DossierCardId[];
  answeredChoice: 'a' | 'b' | 'c' | null;
  submitted: boolean;
}

export interface GovPitchEvaluation {
  programId: GovProgramId;
  pointsUsed: number;
  pointsMax: number;
  overBudget: boolean;
  baseReadiness: number;
  synergyBonus: number;
  questionDelta: number;
  totalReadiness: number;
  threshold: number;
  approved: boolean;
  budgetAwardB: number;
  synergiesTriggered: string[];
  redFlags: string[];
  questionFeedback: string | null;
}

export const PITCH_BUDGET_PTS = 5;

export const DOSSIER_CARDS: DossierCardSpec[] = [
  {
    id: 'matched_super',
    title: 'Matched Super / Private Co-Investment',
    short: 'Matched Co-Invest',
    costPts: 2,
    summary: 'Pair public capital 1:1 with Australian super funds (CSC, AustralianSuper, IFM) or private equity.',
    scores: {
      nrf_crit_tech: 38,
      cefc_arena: 22,
      fmia_nif: 22,
      rdti_ncris: 12,
    },
    synergyLabel: 'Super Co-Invest Charter signed (+10%)',
    synergyBonus: (s) => (s.au.superCoInvestUnlocked ? 10 : 0),
  },
  {
    id: 'clean_ppa_bess',
    title: '100% Hourly Clean PPA & BESS Firming',
    short: 'Clean PPA + BESS',
    costPts: 2,
    summary: 'Contract new solar/wind generation + grid-forming battery storage so racks never extend coal.',
    scores: {
      nrf_crit_tech: 18,
      cefc_arena: 42,
      fmia_nif: 24,
      rdti_ncris: 12,
    },
    synergyLabel: 'Scope 2 Mandate or Clean PPA active (+10%)',
    synergyBonus: (s) =>
      s.au.scope2MandatePassed ||
      s.au.energyBuilt.length > 0 ||
      s.au.constructionQueue.some((q) => q.kind === 'energy')
        ? 10
        : 0,
  },
  {
    id: 'sovereign_ip_shield',
    title: 'Onshore Sovereign IP & CLOUD Act Shield',
    short: 'Sovereign IP Shield',
    costPts: 2,
    summary: 'Australian-owned entity, onshore weights & encryption keys, zero foreign parent kill-switches.',
    scores: {
      nrf_crit_tech: 30,
      cefc_arena: 14,
      fmia_nif: 30,
      rdti_ncris: 24,
    },
    synergyLabel: 'Declined US Hyperscaler Trap (+10%)',
    synergyBonus: (s) => (s.tally.offersRejected >= 1 ? 10 : 0),
  },
  {
    id: 'csiro_uni_crc',
    title: 'CSIRO / University CRC Consortium',
    short: 'CSIRO / Uni CRC',
    costPts: 2,
    summary: 'Partner with CSIRO Data61, NCI Canberra, Pawsey WA, or Australian universities for shared R&D.',
    scores: {
      nrf_crit_tech: 18,
      cefc_arena: 16,
      fmia_nif: 18,
      rdti_ncris: 40,
    },
  },
  {
    id: 'community_benefit',
    title: 'Community Benefit & Regional Jobs Plan',
    short: 'Community Benefit',
    costPts: 1,
    summary: 'Meet FMIA Community Benefit Principles: regional skills, First Nations benefit, and local supply chains.',
    scores: {
      nrf_crit_tech: 16,
      cefc_arena: 18,
      fmia_nif: 30,
      rdti_ncris: 14,
    },
  },
  {
    id: 'rdti_open_efficiency',
    title: 'Eligible Core R&D & TFLOP/W Efficiency Spec',
    short: 'Core R&D + TF/W',
    costPts: 1,
    summary: 'Document novel Australian AI kernel/training experiments (ATO R&DTI) + high TFLOP/s per watt targets.',
    scores: {
      nrf_crit_tech: 16,
      cefc_arena: 18,
      fmia_nif: 14,
      rdti_ncris: 34,
    },
    synergyLabel: 'Ends of Inventions Efficiency active (+8%)',
    synergyBonus: (s) => (s.au.efficiencyFrameworkPassed ? 8 : 0),
  },
  {
    id: 'trap_us_api_resell',
    title: 'Shortcut: Bundle US Hyperscaler API Credits',
    short: 'US API Wrapper (0pt)',
    costPts: 0,
    isTrap: true,
    summary: 'Skip onshore R&D and resell rented US frontier APIs under an Australian label.',
    scores: {
      nrf_crit_tech: -25,
      cefc_arena: -15,
      fmia_nif: -28,
      rdti_ncris: -30,
    },
    trapReason:
      'RED FLAG: Reselling foreign APIs fails NRF onshore value-add, FMIA National Interest, and ATO R&DTI core Australian R&D rules.',
  },
  {
    id: 'trap_coal_baseload',
    title: 'Shortcut: Grid-Only Coal Hookup (No Clean PPA)',
    short: 'Coal Hookup (0pt)',
    costPts: 0,
    isTrap: true,
    summary: 'Plug straight into congested NSW/VIC substations without funding new renewable firming.',
    scores: {
      nrf_crit_tech: -12,
      cefc_arena: -35,
      fmia_nif: -22,
      rdti_ncris: -10,
    },
    trapReason:
      'RED FLAG: CEFC is statutorily barred from funding fossil-fuelled projects without genuine clean-grid additionality.',
  },
];

export const DOSSIER_BY_ID: Record<DossierCardId, DossierCardSpec> = Object.fromEntries(
  DOSSIER_CARDS.map((c) => [c.id, c]),
) as Record<DossierCardId, DossierCardSpec>;

export const GOV_PROGRAMS: GovProgramSpec[] = [
  {
    id: 'nrf_crit_tech',
    short: 'NRF · Critical Tech',
    name: 'National Reconstruction Fund — Critical Technologies',
    agency: 'NRF Corporation (Commonwealth Statutory Body)',
    instrument: 'Co-Investment Equity / Concessional Loan (NOT a free grant)',
    envelope: 'A$15B total · A$1B Critical Tech + A$3B Renewables',
    portraitKey: 'policy_super',
    panelChair: 'NRF Investment Committee',
    panelRole: 'Canberra · Co-Investment Board',
    eyebrow: 'GOVERNMENT AI FUNDING · NATIONAL RECONSTRUCTION FUND',
    openingQuote:
      '“We do not hand out free grants. Bring matched Australian super or private capital, onshore sovereign IP, and a commercial return — and the NRF will co-invest billions alongside you.”',
    threshold: 75,
    baseBudgetB: 2.5,
    bonusUsDepDrop: 3,
    bonusGridStability: 0,
    bonusCorpus: 0,
    bonusTflopsPerW: 0,
    howToApply: [
      'Prepare an investment-grade business case showing commercial return (NRF must earn a positive portfolio return).',
      'Secure matched private or superannuation co-investment (e.g. CSC, AustralianSuper, IFM, venture funds).',
      'Prove Australian value-add in Critical Technologies (sovereign AI compute, models, robotics, or quantum).',
      'Submit an Expression of Interest via the NRF Investment Portal (nrf.gov.au) for direct equity, loan, or guarantee.',
    ],
    officialUrl: 'https://www.nrf.gov.au/',
    officialLabel: 'NRF Portal (nrf.gov.au) ↗',
    question: {
      prompt: 'NRF Board Question: “How will Australian taxpayers get a return — and why won’t this IP walk offshore?”',
      choices: [
        {
          id: 'a',
          label: 'Structured equity + concessional loan matched 1:1 by AU super, with Australian-domiciled IP & anchor gov compute contracts.',
          readinessDelta: 15,
          bonusBudgetB: 0.5,
          feedback: 'Board Approved (+15% & +A$0.5B co-invest upside): Matches the NRF Investment Mandate to the letter.',
        },
        {
          id: 'b',
          label: 'Ask for a non-repayable grant to cover 100% of GPU lease bills from a US cloud vendor.',
          readinessDelta: -20,
          bonusBudgetB: 0,
          feedback: 'Rejected by Mandate (-20%): NRF cannot issue non-repayable grants or subsidise foreign cloud rent.',
        },
        {
          id: 'c',
          label: 'Promise general economic spillovers without a co-investor lined up yet.',
          readinessDelta: 0,
          bonusBudgetB: 0,
          feedback: 'Neutral (0%): Board requires a concrete commercial return and matched co-investment before commitment.',
        },
      ],
    },
  },
  {
    id: 'cefc_arena',
    short: 'CEFC & ARENA',
    name: 'CEFC & ARENA — Clean-Grid AI Compute Finance',
    agency: 'Clean Energy Finance Corporation & ARENA',
    instrument: 'Green Concessional Debt + Rewiring the Nation + ARENA Grant',
    envelope: 'A$20B Rewiring the Nation + CEFC & ARENA clean tech envelopes',
    portraitKey: 'policy_scope2',
    panelChair: 'CEFC & ARENA Clean-Grid Panel',
    panelRole: 'Sydney / Canberra · Clean Energy Finance',
    eyebrow: 'GOVERNMENT AI FUNDING · CEFC & ARENA CLEAN COMPUTE',
    openingQuote:
      '“We finance clean electrons, big batteries, and transmission — never coal extensions. Show us 100% hourly clean additionality and grid-forming storage, and we’ll cut your cost of capital.”',
    threshold: 75,
    baseBudgetB: 2.2,
    bonusUsDepDrop: 0,
    bonusGridStability: 6,
    bonusCorpus: 0,
    bonusTflopsPerW: 0,
    howToApply: [
      'Bundle your AI data centre with new renewable Generation PPAs and grid-forming BESS firming (not existing grid draw).',
      'Demonstrate measurable Scope 2 emissions abatement, PUE efficiency, and AEMO peak-load curtailment capability.',
      'Apply to ARENA (arena.gov.au) for early-stage clean-compute/liquid-cooling pilots, and CEFC (cefc.com.au) for project debt.',
    ],
    officialUrl: 'https://www.cefc.com.au/',
    officialLabel: 'CEFC Finance (cefc.com.au) ↗',
    question: {
      prompt: 'CEFC Panel Question: “What happens to NSW & VIC households during an AEMO summer heatwave peak?”',
      choices: [
        {
          id: 'a',
          label: 'Our racks pause non-urgent training runs and discharge our co-located BESS back into the NEM so households come first.',
          readinessDelta: 15,
          bonusBudgetB: 0.5,
          feedback: 'Panel Impressed (+15% & +A$0.5B green debt): Demand-flexible AI compute turns data centres into grid stabilisers.',
        },
        {
          id: 'b',
          label: 'Run diesel backup generators and ask the state to keep Eraring coal open two more years.',
          readinessDelta: -25,
          bonusBudgetB: 0,
          feedback: 'Disqualified (-25%): Extending coal or diesel violates the CEFC Act clean-energy mandate.',
        },
        {
          id: 'c',
          label: 'Buy cheap unbundled annual carbon offsets after the fact.',
          readinessDelta: -5,
          bonusBudgetB: 0,
          feedback: 'Weak (-5%): Annual offsets do not solve hourly peak substation congestion.',
        },
      ],
    },
  },
  {
    id: 'fmia_nif',
    short: 'Future Made in AU',
    name: 'Future Made in Australia — National Interest Framework',
    agency: 'Australian Treasury & Dept. of Industry, Science & Resources',
    instrument: 'Innovation Fund + Production Tax Incentives',
    envelope: 'A$22.7B over 10 years (FMIA Act)',
    portraitKey: 'leader_pocock',
    panelChair: 'Treasury National Interest Panel',
    panelRole: 'Parliament House · Canberra',
    eyebrow: 'GOVERNMENT AI FUNDING · FUTURE MADE IN AUSTRALIA',
    openingQuote:
      '“Public money must pass the National Interest Framework and Community Benefit Principles: real local jobs, sovereign capability, and regional or First Nations benefit — not corporate welfare.”',
    threshold: 75,
    baseBudgetB: 2.5,
    bonusUsDepDrop: 4,
    bonusGridStability: 0,
    bonusCorpus: 0,
    bonusTflopsPerW: 0,
    howToApply: [
      'Demonstrate alignment with the FMIA National Interest Framework (Net Zero Transformation or Economic Resilience & Security).',
      'Commit to binding Community Benefit Principles: safe local jobs, apprenticeships, domestic supply chains, and First Nations inclusion.',
      'Track open grant rounds and tax incentives via business.gov.au and futuremadeinaustralia.gov.au.',
    ],
    officialUrl: 'https://futuremadeinaustralia.gov.au/',
    officialLabel: 'FMIA Hub (futuremadeinaustralia.gov.au) ↗',
    question: {
      prompt: 'Treasury Question: “Why should Australia fund sovereign AI infrastructure here instead of importing US cloud services?”',
      choices: [
        {
          id: 'a',
          label: 'Economic Security Stream: cuts 85% single-nation dependency, pairs our comparative advantage in solar/minerals with skilled regional jobs.',
          readinessDelta: 15,
          bonusBudgetB: 0.5,
          feedback: 'National Interest Test Passed (+15% & +A$0.5B): Directly satisfies both FMIA Resilience and Net Zero streams.',
        },
        {
          id: 'b',
          label: 'Because we want a subsidy to match US tax breaks, with no local hiring commitments.',
          readinessDelta: -20,
          bonusBudgetB: 0,
          feedback: 'Failed Community Benefit Test (-20%): FMIA explicitly bars subsidies without binding local benefit.',
        },
        {
          id: 'c',
          label: 'It will boost short-term construction jobs for 12 months.',
          readinessDelta: 5,
          bonusBudgetB: 0,
          feedback: 'Partial (+5%): Treasury looks for enduring industrial capability, not just temporary construction.',
        },
      ],
    },
  },
  {
    id: 'rdti_ncris',
    short: 'R&DTI + NCRIS/CRC',
    name: 'R&D Tax Incentive (43.5%) + NCRIS / CRC AI Grants',
    agency: 'AusIndustry, ATO & NCRIS (NCI / Pawsey / CSIRO Data61)',
    instrument: '43.5% Refundable Tax Offset + Industry-University Matched Grants',
    envelope: 'Uncapped statutory R&DTI + NCRIS / CRC / Industry Growth Program',
    portraitKey: 'edith',
    panelChair: 'AusIndustry & CSIRO Review Panel',
    panelRole: 'Canberra · R&D & National Compute',
    eyebrow: 'GOVERNMENT AI FUNDING · STARTUPS, SMEs & RESEARCHERS',
    openingQuote:
      '“You don’t need to be a billion-dollar utility to access government AI funding. Register genuine Australian AI R&D for the 43.5% refundable tax offset, or form a CRC consortium with CSIRO, NCI & Pawsey.”',
    threshold: 75,
    baseBudgetB: 1.8,
    bonusUsDepDrop: 0,
    bonusGridStability: 0,
    bonusCorpus: 4,
    bonusTflopsPerW: 0.25,
    howToApply: [
      'R&D Tax Incentive (R&DTI): Companies with <A$20M turnover claim a 43.5% refundable cash offset for eligible core AI R&D conducted in Australia (register within 10 months of FY end at business.gov.au).',
      'Industry Growth Program (IGP): Matched grants (A$50k–A$5M) for Australian SMEs commercialising sovereign AI & critical tech.',
      'CRC / CRC-P & NCRIS: Partner with Australian universities, CSIRO Data61, NCI Canberra, or Pawsey to unlock shared GPU time & matched R&D grants.',
    ],
    officialUrl: 'https://business.gov.au/grants-and-programs/research-and-development-tax-incentive',
    officialLabel: 'AusIndustry R&DTI (business.gov.au) ↗',
    question: {
      prompt: 'AusIndustry Audit Question: “What makes your AI software work eligible for the 43.5% R&D Tax Incentive?”',
      choices: [
        {
          id: 'a',
          label: 'Documented hypothesis-driven experiments in novel low-wattage training kernels & evaluation benchmarks conducted in Australia.',
          readinessDelta: 15,
          bonusBudgetB: 0.4,
          feedback: 'Audit Compliant (+15% & +A$0.4B): Contemporaneous experimental records on technical uncertainty pass ATO/AusIndustry review.',
        },
        {
          id: 'b',
          label: 'Routine prompt engineering and wiring a frontend onto an overseas commercial API.',
          readinessDelta: -25,
          bonusBudgetB: 0,
          feedback: 'Ineligible (-25%): Routine software integration without new technical knowledge fails the R&DTI core-activity test.',
        },
        {
          id: 'c',
          label: 'We built a cool AI app last year and want to retroactively write up notes at tax time.',
          readinessDelta: -10,
          bonusBudgetB: 0,
          feedback: 'Audit Risk (-10%): AusIndustry requires contemporaneous records created during the R&D work.',
        },
      ],
    },
  },
];

export const GOV_PROGRAM_BY_ID: Record<GovProgramId, GovProgramSpec> = Object.fromEntries(
  GOV_PROGRAMS.map((p) => [p.id, p]),
) as Record<GovProgramId, GovProgramSpec>;

export function createGovFundingSession(programId: GovProgramId = 'nrf_crit_tech'): GovFundingSession {
  return {
    programId,
    selectedCards: [],
    answeredChoice: null,
    submitted: false,
  };
}

export function toggleDossierCard(session: GovFundingSession, cardId: DossierCardId): GovFundingSession {
  const exists = session.selectedCards.includes(cardId);
  const nextCards = exists
    ? session.selectedCards.filter((id) => id !== cardId)
    : [...session.selectedCards, cardId];
  return {
    ...session,
    selectedCards: nextCards,
    submitted: false,
  };
}

export function answerPanelQuestion(
  session: GovFundingSession,
  choice: 'a' | 'b' | 'c',
): GovFundingSession {
  return {
    ...session,
    answeredChoice: choice,
    submitted: true,
  };
}

export function evaluateGovPitch(state: WorldState, session: GovFundingSession): GovPitchEvaluation {
  const program = GOV_PROGRAM_BY_ID[session.programId];
  let pointsUsed = 0;
  let baseReadiness = 15; // Baseline institutional credibility of an Australian applicant
  let synergyBonus = 0;
  const synergiesTriggered: string[] = [];
  const redFlags: string[] = [];

  for (const cid of session.selectedCards) {
    const card = DOSSIER_BY_ID[cid];
    if (!card) continue;
    pointsUsed += card.costPts;
    baseReadiness += card.scores[session.programId] || 0;
    if (card.isTrap && card.trapReason) {
      redFlags.push(card.trapReason);
    }
    if (card.synergyBonus && card.synergyLabel) {
      const sb = card.synergyBonus(state);
      if (sb > 0) {
        synergyBonus += sb;
        synergiesTriggered.push(card.synergyLabel);
      }
    }
  }

  let questionDelta = 0;
  let questionBudgetBonus = 0;
  let questionFeedback: string | null = null;
  if (session.answeredChoice) {
    const ch = program.question.choices.find((c) => c.id === session.answeredChoice);
    if (ch) {
      questionDelta = ch.readinessDelta;
      questionBudgetBonus = ch.bonusBudgetB;
      questionFeedback = ch.feedback;
    }
  }

  const overBudget = pointsUsed > PITCH_BUDGET_PTS;
  const totalReadiness = Math.max(0, Math.min(100, baseReadiness + synergyBonus + questionDelta));
  const approved = !overBudget && session.submitted && totalReadiness >= program.threshold;
  const budgetAwardB = Math.round((program.baseBudgetB + (approved ? questionBudgetBonus : 0)) * 100) / 100;

  return {
    programId: session.programId,
    pointsUsed,
    pointsMax: PITCH_BUDGET_PTS,
    overBudget,
    baseReadiness,
    synergyBonus,
    questionDelta,
    totalReadiness,
    threshold: program.threshold,
    approved,
    budgetAwardB,
    synergiesTriggered,
    redFlags,
    questionFeedback,
  };
}

export function canClaimGovGrant(au: AustraliaState, programId: GovProgramId): string | null {
  if (!GOV_PROGRAM_BY_ID[programId]) return 'Unknown government funding program.';
  if (au.govGrantsWon.includes(programId)) {
    return `${GOV_PROGRAM_BY_ID[programId].short} funding tranche already secured.`;
  }
  return null;
}
