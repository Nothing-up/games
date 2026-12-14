/**
 * Open Registry of Australian National Reconstruction Fund (NRF) Co-Investors
 * & "Ends of Inventions" AI Startup Outreach Network for Masaq's Reach.
 *
 * Exported to `https://github.com/Nothing-up/reach-data` as `investors/nrf-au.json`.
 * Every entry cites public NRF / co-investor announcements so Australian AI startups
 * building efficient onshore models through Ends of Inventions Labs can discover and
 * reach out to proven NRF co-investment partners.
 *
 * Pure TypeScript with zero DOM or Node dependencies — fully unit-testable.
 */
export const REACH_INVESTORS_URL = 'https://github.com/Nothing-up/reach-data/blob/main/investors/nrf-au.json';
export const REACH_INVESTORS_ISSUE_BASE = 'https://github.com/Nothing-up/reach-data/issues/new';
const CHECKED = '2026-11-30';
export const NRF_CO_INVESTORS = [
    {
        id: 'main_sequence',
        name: 'Main Sequence Ventures',
        short: 'Main Sequence',
        kind: 'vc_deep_tech',
        hq: 'Sydney / Melbourne, AU',
        stageFocus: 'Seed → Series C · Deep Tech & NRF Emerging Companies Fund (A$150M)',
        aiThesis: 'CSIRO-founded deep-tech VC and formal NRF partner via the A$150M Main Sequence NRF Emerging Companies Fund (rounds under A$30M). Ideal lead for sovereign AI, efficient training kernels, and research spinouts.',
        nrfCoInvestments: [
            {
                company: 'Main Sequence NRF Emerging Companies Fund',
                sector: 'Deep Tech Co-Investment Sub-Fund',
                year: '2025–2026',
                nrfCommitment: 'A$150M partnership',
                roundSummary: 'Dedicated co-investment vehicle pairing NRF capital with Main Sequence for sub-A$30M deep-tech rounds.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
            {
                company: 'Quantum Brilliance',
                sector: 'Quantum Hardware',
                year: '2024–2026',
                nrfCommitment: 'A$23M total (A$13M + A$10M)',
                roundSummary: 'Room-temperature diamond quantum foundry in Melbourne/ACT alongside Innovation Victoria, Investible & Rampersand.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
            {
                company: 'Myriota',
                sector: 'Satellite IoT & Edge',
                year: '2024–2026',
                nrfCommitment: 'A$45M total (A$25M + A$20M)',
                roundSummary: 'A$60M Series C alongside Hostplus and Funds SA to scale sovereign satellite IoT.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
            {
                company: 'Morse Micro',
                sector: 'Semiconductors (Wi-Fi HaLow)',
                year: '2025',
                nrfCommitment: 'A$35M',
                roundSummary: 'A$88M Series C alongside MegaChips, Blackbird, Hostplus, Uniseed & UniSuper.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
            {
                company: 'Gilmour Space Technologies',
                sector: 'Aerospace & Sovereign Launch',
                year: '2026',
                nrfCommitment: 'A$75M',
                roundSummary: 'A$217M Series E co-led by NRFC and Hostplus.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
        ],
        website: 'https://www.mseq.vc/',
        contactUrl: 'https://www.mseq.vc/contact',
        emailHint: 'pitch@mseq.vc',
        checked: CHECKED,
    },
    {
        id: 'blackbird',
        name: 'Blackbird Ventures',
        short: 'Blackbird',
        kind: 'vc_deep_tech',
        hq: 'Sydney / Melbourne, AU',
        stageFocus: 'Pre-Seed → Growth · Frontier Software, AI & Hardware',
        aiThesis: 'Australia’s largest VC; repeatedly co-invested alongside NRFC in sovereign AI (Harrison.ai), silicon (Morse Micro), and hard tech (Gilmour Space).',
        nrfCoInvestments: [
            {
                company: 'Harrison.ai',
                sector: 'Medical AI',
                year: '2025',
                nrfCommitment: 'A$32M',
                roundSummary: 'US$112M Series C scaling Australian clinical diagnostic AI onshore alongside Aware Super & Horizons.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
            {
                company: 'Morse Micro',
                sector: 'Semiconductors',
                year: '2025',
                nrfCommitment: 'A$35M',
                roundSummary: 'A$88M Series C for Australian-designed Wi-Fi HaLow chips.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
            {
                company: 'Gilmour Space Technologies',
                sector: 'Aerospace',
                year: '2026',
                nrfCommitment: 'A$75M',
                roundSummary: 'A$217M Series E alongside NRFC, Hostplus, HESTA & Future Fund.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
        ],
        website: 'https://www.blackbird.vc/',
        contactUrl: 'https://www.blackbird.vc/contact',
        emailHint: 'hello@blackbird.vc',
        checked: CHECKED,
    },
    {
        id: 'hostplus',
        name: 'Hostplus Superannuation',
        short: 'Hostplus',
        kind: 'super_fund',
        hq: 'Melbourne, AU',
        stageFocus: 'Series B → Growth · Institutional Super Co-Lead',
        aiThesis: 'Australia’s most active industry super fund in deep-tech VC and direct co-investment; co-led Gilmour Space with NRFC and backed Myriota & Morse Micro.',
        nrfCoInvestments: [
            {
                company: 'Gilmour Space Technologies',
                sector: 'Aerospace',
                year: '2026',
                nrfCommitment: 'A$75M',
                roundSummary: 'Jointly led A$217M Series E with NRFC.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
            {
                company: 'Myriota',
                sector: 'Satellite IoT',
                year: '2024–2026',
                nrfCommitment: 'A$45M total',
                roundSummary: 'Co-invested alongside NRFC, Main Sequence & Funds SA.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
            {
                company: 'Morse Micro',
                sector: 'Semiconductors',
                year: '2025',
                nrfCommitment: 'A$35M',
                roundSummary: 'Participated in A$88M Series C alongside NRFC.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
        ],
        website: 'https://hostplus.com.au/',
        contactUrl: 'https://hostplus.com.au/about-us/contact-us',
        emailHint: 'investments@hostplus.com.au',
        checked: CHECKED,
    },
    {
        id: 'aware_super',
        name: 'Aware Super',
        short: 'Aware Super',
        kind: 'super_fund',
        hq: 'Sydney / Melbourne, AU',
        stageFocus: 'Growth Equity & Infrastructure · Sovereign AI & Digital Infra',
        aiThesis: 'Major Australian super fund that co-led Harrison.ai’s US$112M Series C alongside NRFC’s A$32M stake, proving super appetite for commercial Australian AI.',
        nrfCoInvestments: [
            {
                company: 'Harrison.ai',
                sector: 'Medical AI',
                year: '2025',
                nrfCommitment: 'A$32M',
                roundSummary: 'Co-led US$112M Series C with ECP & Horizons Ventures alongside NRFC.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
        ],
        website: 'https://aware.com.au/',
        contactUrl: 'https://aware.com.au/contact-us',
        emailHint: 'investments@aware.com.au',
        checked: CHECKED,
    },
    {
        id: 'hesta',
        name: 'HESTA',
        short: 'HESTA',
        kind: 'super_fund',
        hq: 'Melbourne, AU',
        stageFocus: 'Growth & Impact Infrastructure · Health, Clean Tech & Sovereign AI',
        aiThesis: 'Health & community-services industry super fund backing Australian deep tech alongside NRFC; strong alignment with clean-grid & civic/health AI models.',
        nrfCoInvestments: [
            {
                company: 'Gilmour Space Technologies',
                sector: 'Aerospace',
                year: '2026',
                nrfCommitment: 'A$75M',
                roundSummary: 'Co-invested in A$217M Series E alongside NRFC & Hostplus.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
        ],
        website: 'https://www.hesta.com.au/',
        contactUrl: 'https://www.hesta.com.au/contact-us',
        emailHint: 'investments@hesta.com.au',
        checked: CHECKED,
    },
    {
        id: 'unisuper_ngs',
        name: 'UniSuper & NGS Super',
        short: 'UniSuper / NGS',
        kind: 'super_fund',
        hq: 'Melbourne / Sydney, AU',
        stageFocus: 'Growth & Research-Linked Tech · Higher-Ed Super Capital',
        aiThesis: 'Higher-education and community super funds that co-invested alongside NRFC in Morse Micro and Gilmour Space; natural fit for university-linked Ends of Inventions AI startups.',
        nrfCoInvestments: [
            {
                company: 'Morse Micro',
                sector: 'Semiconductors',
                year: '2025',
                nrfCommitment: 'A$35M',
                roundSummary: 'UniSuper & NGS Super backed A$88M Series C alongside NRFC.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
            {
                company: 'Gilmour Space Technologies',
                sector: 'Aerospace',
                year: '2026',
                nrfCommitment: 'A$75M',
                roundSummary: 'NGS Super co-invested in A$217M Series E alongside NRFC.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
        ],
        website: 'https://www.unisuper.com.au/',
        contactUrl: 'https://www.unisuper.com.au/contact-us',
        emailHint: 'investments@unisuper.com.au',
        checked: CHECKED,
    },
    {
        id: 'future_fund',
        name: 'Future Fund',
        short: 'Future Fund',
        kind: 'sovereign_state',
        hq: 'Melbourne, AU',
        stageFocus: 'Late-Stage Growth & National Infrastructure · Sovereign Wealth',
        aiThesis: 'Australia’s sovereign wealth fund; co-invested with NRFC in Gilmour Space and invests across Australian digital & clean-energy infrastructure.',
        nrfCoInvestments: [
            {
                company: 'Gilmour Space Technologies',
                sector: 'Aerospace',
                year: '2026',
                nrfCommitment: 'A$75M',
                roundSummary: 'Participated in A$217M Series E alongside NRFC & Hostplus.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
        ],
        website: 'https://www.futurefund.gov.au/',
        contactUrl: 'https://www.futurefund.gov.au/contact',
        emailHint: 'contact@futurefund.gov.au',
        checked: CHECKED,
    },
    {
        id: 'innovation_vic',
        name: 'Innovation Victoria (Breakthrough Victoria)',
        short: 'Innovation VIC',
        kind: 'sovereign_state',
        hq: 'Melbourne, VIC',
        stageFocus: 'Seed → Series B · Victorian Deep Tech & AI Commercialisation',
        aiThesis: 'Victorian state deep-tech fund; co-invested with NRFC in Quantum Brilliance to build sovereign hardware in Melbourne. Strong partner for VIC-based AI startups.',
        nrfCoInvestments: [
            {
                company: 'Quantum Brilliance',
                sector: 'Quantum Hardware',
                year: '2024–2026',
                nrfCommitment: 'A$23M total',
                roundSummary: 'Co-invested alongside NRFC, Main Sequence, Investible & Rampersand.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
        ],
        website: 'https://breakthroughvictoria.com/',
        contactUrl: 'https://breakthroughvictoria.com/contact/',
        emailHint: 'investments@breakthroughvictoria.com',
        checked: CHECKED,
    },
    {
        id: 'funds_sa',
        name: 'Funds SA',
        short: 'Funds SA',
        kind: 'sovereign_state',
        hq: 'Adelaide, SA',
        stageFocus: 'Series B → Growth · South Australian Institutional Capital',
        aiThesis: 'South Australia’s public investment manager; co-invested alongside NRFC in Myriota (Adelaide) and Gilmour Space. Ideal for SA clean-grid AI clusters & startups.',
        nrfCoInvestments: [
            {
                company: 'Myriota',
                sector: 'Satellite IoT',
                year: '2026',
                nrfCommitment: 'A$45M total',
                roundSummary: 'Joined A$60M Series C alongside NRFC, Main Sequence & Hostplus.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
            {
                company: 'Gilmour Space Technologies',
                sector: 'Aerospace',
                year: '2026',
                nrfCommitment: 'A$75M',
                roundSummary: 'Participated in A$217M Series E alongside NRFC.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
        ],
        website: 'https://www.funds.sa.gov.au/',
        contactUrl: 'https://www.funds.sa.gov.au/contact/',
        emailHint: 'info@funds.sa.gov.au',
        checked: CHECKED,
    },
    {
        id: 'qic',
        name: 'QIC (Queensland Investment Corporation)',
        short: 'QIC',
        kind: 'sovereign_state',
        hq: 'Brisbane, QLD',
        stageFocus: 'Growth Equity & Infrastructure · QLD / National Tech & Clean Energy',
        aiThesis: 'Queensland’s global institutional investor; co-invested with NRFC in Gilmour Space and invests in sovereign infrastructure & venture growth.',
        nrfCoInvestments: [
            {
                company: 'Gilmour Space Technologies',
                sector: 'Aerospace',
                year: '2026',
                nrfCommitment: 'A$75M',
                roundSummary: 'Co-invested in A$217M Series E alongside NRFC & Hostplus.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
        ],
        website: 'https://www.qic.com/',
        contactUrl: 'https://www.qic.com/contact-us',
        emailHint: 'info@qic.com',
        checked: CHECKED,
    },
    {
        id: 'uniseed_startmate',
        name: 'Uniseed & Startmate',
        short: 'Uniseed / Startmate',
        kind: 'vc_deep_tech',
        hq: 'Melbourne / Sydney, AU',
        stageFocus: 'Pre-Seed → Seed · University Spinouts & Early AI Founders',
        aiThesis: 'Australia’s premier university-research commercialisation fund (Uniseed) and founder accelerator (Startmate), both co-investors in NRF-backed Morse Micro. Best first cheque for early Ends of Inventions startups.',
        nrfCoInvestments: [
            {
                company: 'Morse Micro',
                sector: 'Semiconductors',
                year: '2025',
                nrfCommitment: 'A$35M',
                roundSummary: 'Early & follow-on backers alongside NRFC, Blackbird & Main Sequence.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
        ],
        website: 'https://uniseed.com/',
        contactUrl: 'https://uniseed.com/contact/',
        emailHint: 'info@uniseed.com',
        checked: CHECKED,
    },
    {
        id: 'investible_rampersand',
        name: 'Investible & Rampersand',
        short: 'Investible / Rampersand',
        kind: 'vc_deep_tech',
        hq: 'Sydney / Melbourne, AU',
        stageFocus: 'Seed → Series A · Early Deep Tech, Climate & Applied AI',
        aiThesis: 'Early-stage Australian VCs that co-invested alongside NRFC in Quantum Brilliance; strong match for Seed/Series A AI startups building efficient models.',
        nrfCoInvestments: [
            {
                company: 'Quantum Brilliance',
                sector: 'Quantum Hardware',
                year: '2024–2026',
                nrfCommitment: 'A$23M total',
                roundSummary: 'Co-invested alongside NRFC, Main Sequence & Innovation Victoria.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
        ],
        website: 'https://www.investible.com/',
        contactUrl: 'https://www.investible.com/contact',
        emailHint: 'pitch@investible.com',
        checked: CHECKED,
    },
    {
        id: 'wollemi_horizons',
        name: 'Wollemi Capital Group & Horizons Ventures',
        short: 'Wollemi / Horizons',
        kind: 'growth_strategic',
        hq: 'Sydney, AU / Global',
        stageFocus: 'Series B → C · Climate-Aligned AI & Frontier Healthcare',
        aiThesis: 'Co-investors with NRFC in Harrison.ai’s US$112M Series C; Wollemi focuses on climate-aligned growth capital, fitting low-wattage clean-grid AI.',
        nrfCoInvestments: [
            {
                company: 'Harrison.ai',
                sector: 'Medical AI',
                year: '2025',
                nrfCommitment: 'A$32M',
                roundSummary: 'Backed Harrison.ai alongside NRFC, Aware Super, ECP, Ord Minnett & Blackbird.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
        ],
        website: 'https://wollemicapital.com/',
        contactUrl: 'https://wollemicapital.com/contact',
        emailHint: 'hello@wollemicapital.com',
        checked: CHECKED,
    },
    {
        id: 'rcf_wesfarmers',
        name: 'Resource Capital Funds (RCF) & Wesfarmers',
        short: 'RCF / Wesfarmers',
        kind: 'growth_strategic',
        hq: 'Perth, WA',
        stageFocus: 'Industrial Scale-Up & Sovereign Supply Chains',
        aiThesis: 'Strategic industrial co-investors alongside NRFC in Russell Mineral Equipment (RCF) and Built Living (Wesfarmers A$100M equity + NRFC A$120M debt). Ideal for industrial AI & WA critical-minerals compute.',
        nrfCoInvestments: [
            {
                company: 'Russell Mineral Equipment (RME)',
                sector: 'Advanced Manufacturing & Mining Tech',
                year: '2024',
                nrfCommitment: 'A$40M',
                roundSummary: 'Early NRFC landmark investment alongside Resource Capital Funds.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
            {
                company: 'Built Living',
                sector: 'Advanced Manufacturing',
                year: '2025–2026',
                nrfCommitment: 'A$120M debt',
                roundSummary: 'Paired with A$100M Wesfarmers equity and A$20M WA Government contribution.',
                sourceUrl: 'https://www.nrf.gov.au/',
            },
        ],
        website: 'https://www.wesfarmers.com.au/',
        contactUrl: 'https://www.wesfarmers.com.au/contact-us',
        emailHint: 'info@wesfarmers.com.au',
        checked: CHECKED,
    },
];
export const NRF_INVESTOR_BY_ID = Object.fromEntries(NRF_CO_INVESTORS.map((inv) => [inv.id, inv]));
export function buildStartupInvestorPitch(investor, input) {
    const mode = input.mode || 'single_startup';
    const startup = (input.startupName || 'Our Sovereign AI Startup').trim();
    const founder = (input.founderName || 'Founder').trim();
    const focus = (input.modelFocus || 'right-sized, auditable Australian AI models').trim();
    const raise = (input.targetRaiseAudM || '5').trim();
    const eff = (input.efficiencyNote ||
        'Nothing Up’s Ends of Inventions Labs open efficiency training stack (maximising useful TFLOP/s per watt on clean-firmed Australian compute)').trim();
    const dealsList = investor.nrfCoInvestments.map((d) => d.company).join(', ');
    if (mode === 'compute_pool') {
        const subject = `A$2M Australian Sovereign Compute Pool (NRF + AU Data Centres + Ends of Inventions) — ${investor.short}`;
        const body = [
            `Dear ${investor.name} Investment Team,`,
            '',
            `Today Australia has essentially one homegrown frontier model effort, yet A$1M from a syndicate of NRF co-investors matched 1:1 by A$1M from the National Reconstruction Fund (A$2M total) — paired with off-peak / wholesale GPU hours from Australian sovereign data centres — can train 55 to 200+ production-grade Australian 1B models.`,
            '',
            `Because ${investor.short} has already co-invested alongside the NRF (${dealsList}), we are inviting you to join an Australian Sovereign Compute-for-Equity Pool powered by ${eff}:`,
            '',
            '• NRF-Compliant Structure (Compute SAFEs): Instead of grants, the pool awards A$25k–A$50k onshore GPU tranches to 40–100+ Australian AI startups in exchange for small SAFEs/warrants — giving the syndicate portfolio-wide upside for the cost of a single Seed round.',
            '• Australian Data Centre Partnership + Efficiency Rating: Participating Australian operators (Firmus, NEXTDC, CDC, NCI, Pawsey, ResetData) contribute off-peak / solar-surplus clean GPU hours to capture local startups early, and are publicly benchmarked and rated on our Ends of Inventions Efficiency Standard (TFLOP/s per watt) in datacentres/au.json.',
            '• Ends of Inventions Efficiency Multiplier: Pre-validated, free-for-Australian-use training schedules cut wasted GPU burn by 60–80%, turning A$15k–A$35k of onshore compute (+ 43.5% R&DTI offset) into a shipped 1B Australian domain model.',
            '',
            'Would you be open to a 20-minute briefing on co-anchoring the A$1M investor tranche alongside NRF and our Australian data centre partners?',
            '',
            'Kind regards,',
            `${founder}${input.startupName ? ` · ${startup}` : ''}`,
            `Via Nothing Up · Ends of Inventions Labs & Open NRF Co-Investor Registry (${REACH_INVESTORS_URL})`,
        ].join('\n');
        return { subject, body };
    }
    const subject = `${startup} — Sovereign Australian AI (Ends of Inventions Stack) · A$${raise}M NRF Co-Investment Inquiry`;
    const body = [
        `Dear ${investor.name} Investment Team,`,
        '',
        `I am reaching out from ${startup}. We are building ${focus} in Australia using ${eff}.`,
        '',
        `Because ${investor.short} has a proven track record co-investing alongside the National Reconstruction Fund (${dealsList}), we would love to introduce our A$${raise}M round as an NRF Critical Technologies / R&DTI-eligible sovereign AI opportunity:`,
        '',
        '• Onshore Sovereign IP: Models trained and owned in Australia — no US CLOUD Act lock-in or foreign API reselling.',
        '• High Compute Efficiency (TFLOP/s per W): Built on Ends of Inventions Labs’ free-for-Australian-use training schedules, cutting the megawatts and capex required to reach commercial performance.',
        '• Clean-Grid & Commercial Fit: Designed to run on Australian clean-firmed clusters (NCI, Pawsey, NEXTDC, CDC, Firmus) rated on our Ends of Inventions Efficiency Standard, with clear commercial return for matched private + NRF co-investment.',
        '',
        'Would you be open to a 20-minute introductory call or reviewing our short technical & commercial memo?',
        '',
        `Kind regards,`,
        `${founder}`,
        `${startup}`,
        `Via Nothing Up · Ends of Inventions Labs & Masaq’s Reach Open NRF Co-Investor Registry (${REACH_INVESTORS_URL})`,
    ].join('\n');
    return { subject, body };
}
export function buildInvestorMailto(investor, input) {
    const { subject, body } = buildStartupInvestorPitch(investor, input);
    const href = `mailto:${encodeURIComponent(investor.emailHint)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    return { href, subject, body };
}
export function buildNrfInvestorIssueUrl(investor) {
    const params = new URLSearchParams({
        template: 'nrf-investor.yml',
        title: investor
            ? `[NRF Co-Investor] Update ${investor.name} (${investor.id})`
            : '[NRF Co-Investor] Add new NRF co-investment partner',
    });
    return `${REACH_INVESTORS_ISSUE_BASE}?${params.toString()}`;
}
