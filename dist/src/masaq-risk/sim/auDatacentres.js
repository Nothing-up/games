const CHECKED = '2026-11-30';
/** Entries corrected or added after a web check on this date (ResetData, Sharon AI, Firmus, DUG, Micron21). */
const RECHECKED = '2026-12-09';
const REACH_REPO = 'https://github.com/Nothing-up/reach-data';
function m(value, unit, kind, label, source, url, checked = CHECKED) {
    return { value, unit, kind, label, source, url, checked };
}
export const AU_DATACENTRES = [
    {
        id: 'nci_gadi',
        name: 'NCI Australia (Gadi)',
        operator: 'National Computational Infrastructure · ANU',
        suburb: 'Acton · Canberra',
        state: 'ACT',
        ownership: 'au_sovereign',
        cooling: 'direct_liquid',
        gameDcId: 'nci_canberra',
        mapNodeId: 'dc_nci',
        capacityMw: m(4, 'MW', 'reported', 'Current national research supercomputer hall (~120 next-gen GPUs against 3× demand)', 'ACS Information Age (Oct 2026)', 'https://ia.acs.org.au/article/2026/australia-s-top-supercomputer-may-see--closure--if-not-replaced.html'),
        pue: m(1.25, 'PUE', 'estimate', 'Direct liquid-cooled HPC hall estimate (awaiting official annual PUE)', 'NCI Australia / HPC benchmark estimate', 'https://nci.org.au/'),
        tflopsPerW: m(1.1, 'TFLOP/s per W', 'estimate', 'Mixed Cascade Lake CPU + limited GPU nodes (FP8/FP16 effective estimate)', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO),
        cleanPpaNote: 'ACT 100% renewable electricity jurisdiction.',
        deals: [
            {
                title: 'NCRIS National Research Infrastructure Allocation',
                partner: 'Australian Government · ANU · CSIRO · BoM',
                year: '2024–2026',
                summary: 'Federal research compute backing weather, climate, and university AI workloads; replacement funding under review.',
                sourceUrl: 'https://nci.org.au/',
            },
        ],
        outreach: {
            contactLabel: 'NCI Australia Contact',
            contactUrl: 'https://nci.org.au/about-us/contact-us',
            emailHint: 'help@nci.org.au',
        },
    },
    {
        id: 'cdc_hume_ec',
        name: 'CDC Data Centres (Hume & Eastern Creek)',
        operator: 'CDC Data Centres (CSC Super / Infratil)',
        suburb: 'Hume ACT & Eastern Creek NSW',
        state: 'ACT',
        ownership: 'au_super_backed',
        cooling: 'direct_liquid',
        gameDcId: 'nci_canberra',
        mapNodeId: 'dc_nci',
        capacityMw: m(260, 'MW', 'reported', 'Operating + committed Australian sovereign & PROTECTED government campus capacity', 'Infratil / CDC Investor Briefings', 'https://cdcdatacentres.com/'),
        pue: m(1.22, 'PUE', 'reported', 'Closed-loop zero-water-consumption cooling design across new AI-ready halls', 'CDC Sustainability Disclosures', 'https://cdcdatacentres.com/sustainability/'),
        tflopsPerW: m(1.45, 'TFLOP/s per W', 'estimate', 'High-density liquid-ready colocation halls; tenant GPU efficiency unverified', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO),
        cleanPpaNote: 'ACT campuses on 100% renewable grid; NSW campuses contracting firm clean PPAs.',
        deals: [
            {
                title: 'Commonwealth Superannuation Corp (CSC) & Future Fund Backing',
                partner: 'CSC · Future Fund · Infratil',
                year: '2024–2026',
                summary: 'Australian sovereign & super institutional ownership funding PROTECTED-certified sovereign cloud halls.',
                sourceUrl: 'https://cdcdatacentres.com/',
            },
            {
                title: 'Marsden Park & Brooklyn AI-Ready Expansion',
                partner: 'CDC · NSW / VIC Grid Operators',
                year: '2025–2026',
                summary: 'Multi-hundred-MW high-density expansion designed for direct liquid cooling.',
                sourceUrl: 'https://cdcdatacentres.com/',
            },
        ],
        outreach: {
            contactLabel: 'CDC Sustainability & Media',
            contactUrl: 'https://cdcdatacentres.com/contact/',
            emailHint: 'info@cdcdatacentres.com',
        },
    },
    {
        id: 'pawsey_setonix',
        name: 'Pawsey Supercomputing Centre (Setonix)',
        operator: 'Pawsey · CSIRO & WA Universities',
        suburb: 'Kensington · Perth',
        state: 'WA',
        ownership: 'au_sovereign',
        cooling: 'direct_liquid',
        gameDcId: 'pawsey_wa',
        mapNodeId: 'dc_pawsey',
        capacityMw: m(3, 'MW', 'reported', 'HPE Cray EX Setonix AMD Instinct MI250X GPU partition + geothermal cooling', 'Pawsey Supercomputing Centre', 'https://pawsey.org.au/systems/setonix/'),
        pue: m(1.18, 'PUE', 'reported', 'Geothermal groundwater cooling + direct liquid-cooled Cray EX cabinets', 'Pawsey Green500 / Sustainability', 'https://pawsey.org.au/'),
        tflopsPerW: m(1.25, 'TFLOP/s per W', 'reported', 'Green500-ranked AMD MI250X efficiency (FP16/FP64 HPC baseline)', 'TOP500 / Green500 Setonix Filing', 'https://top500.org/'),
        cleanPpaNote: 'Groundwater cooling + WA renewable research campus integration.',
        deals: [
            {
                title: 'SKA Radio Astronomy & National AI Research Compute',
                partner: 'CSIRO · Curtin · UWA · ECU · Murdoch',
                year: '2024–2026',
                summary: 'Flagship Australian public supercomputer supporting radio astronomy, genomics, and sovereign AI research.',
                sourceUrl: 'https://pawsey.org.au/systems/setonix/',
            },
        ],
        outreach: {
            contactLabel: 'Pawsey Contact',
            contactUrl: 'https://pawsey.org.au/contact/',
            emailHint: 'help@pawsey.org.au',
        },
    },
    {
        id: 'nextdc_p2',
        name: 'NEXTDC P2 Perth',
        operator: 'NEXTDC (ASX: NXT)',
        suburb: 'East Perth · WA',
        state: 'WA',
        ownership: 'au_sovereign',
        cooling: 'direct_liquid',
        gameDcId: 'pawsey_wa',
        mapNodeId: 'dc_pawsey',
        capacityMw: m(20, 'MW', 'official', 'Tier IV sovereign colocation facility with direct subsea cable landing access', 'NEXTDC Annual Report', 'https://www.nextdc.com/data-centres/p2-perth-data-centre'),
        pue: m(1.28, 'PUE', 'reported', 'NABERS 5-Star energy efficiency rated design across NEXTDC Gen-3 halls', 'NEXTDC ESG / NABERS', 'https://www.nextdc.com/about-us/sustainability'),
        tflopsPerW: m(1.35, 'TFLOP/s per W', 'estimate', 'Colocation estimate pending official tenant AI rack TFLOP/s per W reporting', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO),
        cleanPpaNote: 'Carbon-neutral certified corporate operations; WA clean PPA expansion underway.',
        deals: [
            {
                title: 'INDIGO / Oman-Australia Subsea Cable Interconnect',
                partner: 'NEXTDC · Subsea Consortium',
                year: '2024–2026',
                summary: 'Low-latency western gateway linking Perth directly to Singapore, Jakarta, and Europe.',
                sourceUrl: 'https://www.nextdc.com/data-centres/p2-perth-data-centre',
            },
        ],
        outreach: {
            contactLabel: 'NEXTDC Sustainability & IR',
            contactUrl: 'https://www.nextdc.com/contact-us',
            emailHint: 'investorrelations@nextdc.com',
        },
    },
    {
        id: 'nextdc_m3',
        name: 'NEXTDC M3 Melbourne',
        operator: 'NEXTDC (ASX: NXT)',
        suburb: 'West Footscray · VIC',
        state: 'VIC',
        ownership: 'au_sovereign',
        cooling: 'direct_liquid',
        gameDcId: 'melbourne_sovereign',
        mapNodeId: 'dc_melb',
        capacityMw: m(150, 'MW', 'official', 'Flagship hyperscale & AI Factory colocation campus in Melbourne West', 'NEXTDC ASX Releases', 'https://www.nextdc.com/data-centres/m3-melbourne-data-centre'),
        pue: m(1.25, 'PUE', 'reported', 'High-density liquid-cooling-ready AI halls (NABERS-benchmarked design)', 'NEXTDC ESG Report', 'https://www.nextdc.com/about-us/sustainability'),
        tflopsPerW: m(1.6, 'TFLOP/s per W', 'estimate', 'NVIDIA DGX-Ready liquid-cooled AI Factory halls (awaiting operator official metric)', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO),
        cleanPpaNote: 'Connected to Victorian renewable zone; Scope 2 hourly clean matching still voluntary.',
        deals: [
            {
                title: 'NVIDIA AI Factory & Sovereign Cloud Partnership',
                partner: 'NEXTDC · NVIDIA',
                year: '2024–2026',
                summary: 'Certified AI Factory halls supporting liquid-cooled Blackwell-class racks on Australian-owned infrastructure.',
                sourceUrl: 'https://www.nextdc.com/news',
            },
        ],
        outreach: {
            contactLabel: 'NEXTDC Sustainability & IR',
            contactUrl: 'https://www.nextdc.com/contact-us',
            emailHint: 'investorrelations@nextdc.com',
        },
    },
    {
        id: 'firmus_tas',
        name: 'Firmus AI Factories · Project Southgate (Melbourne & Tasmania)',
        operator: 'Firmus Technologies (AU, private)',
        suburb: 'Melbourne VIC · St Leonards & Bell Bay TAS',
        state: 'TAS',
        ownership: 'au_sovereign',
        cooling: 'immersion',
        gameDcId: 'melbourne_sovereign',
        mapNodeId: 'dc_melb',
        capacityMw: m(41, 'MW', 'reported', 'Melbourne AI Factory, ~41 MW IT power, listed operational (about 18,400 GB300 GPUs contracted). Tasmania not counted: St Leonards ~90 MW initial and Bell Bay ~288 MW approved Aug 2026, ~36,800 GB300 due late 2026', 'Epoch AI data-centre directory (updated Aug 2026)', 'https://epoch.ai/data/ai-data-centers/directory/southgate-melbourne', RECHECKED),
        pue: m(1.05, 'PUE', 'estimate', 'Firmus’s own immersion-cooling claim (~1.05); no audited site PUE found', 'Firmus Technologies', 'https://www.firmus.co/', RECHECKED),
        tflopsPerW: m(2.15, 'TFLOP/s per W', 'estimate', 'Highest estimated AU facility efficiency due to 1.05 PUE immersion cooling + modern GPUs', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO),
        cleanPpaNote: 'Tasmanian sites on Hydro Tasmania renewable electricity; Melbourne on the Victorian grid.',
        deals: [
            {
                title: 'Multi-year hyperscale contract at Project Southgate Melbourne',
                partner: 'Firmus · unnamed global hyperscale customer',
                year: '2026',
                summary: 'March 2026 multi-billion-dollar agreement for about 18,400 NVIDIA GB300 GPUs at the Melbourne AI Factory; most of the site is contracted.',
                sourceUrl: 'https://firmus.co/newsroom/firmus-signs-multi-year-agreement-with-global-hyperscale-customer-at-project-southgate',
            },
            {
                title: 'US$10B private debt facility for Southgate',
                partner: 'Firmus · funds managed by Blackstone · Coatue',
                year: '2026',
                summary: 'February 2026 debt facility funding the next phase of Southgate. Debt, not equity: Firmus stays Australian-owned.',
                sourceUrl: 'https://firmus.co/newsroom/southgate-expansion',
            },
            {
                title: 'Project Southgate alliance',
                partner: 'Firmus · CDC Data Centres · NVIDIA',
                year: '2025',
                summary: 'October 2025 alliance to take Southgate to 1.6 GW of planned capacity across Australia.',
                sourceUrl: 'https://nvidianews.nvidia.com/news/nvidia-expands-ai-infrastructure-capacity-in-partnership-with-australias-data-center-ecosystem',
            },
        ],
        outreach: {
            contactLabel: 'Firmus Technologies Contact',
            contactUrl: 'https://www.firmus.co/contact',
            emailHint: 'hello@firmus.co',
        },
    },
    {
        id: 'resetdata_mel_syd',
        name: 'ResetData AI-F1 (Melbourne)',
        operator: 'ResetData (Centuria Capital Group · ASX: CNI)',
        suburb: '818 Bourke St · Docklands, Melbourne',
        state: 'VIC',
        ownership: 'au_sovereign',
        cooling: 'immersion',
        gameDcId: 'melbourne_sovereign',
        mapNodeId: 'dc_melb',
        capacityMw: m(12, 'MW', 'estimate', 'Not published. One NVIDIA H200 site in an existing Centuria-managed office building; the figure is our placeholder', 'ResetData / Centuria (AI-F1 launch)', 'https://datacenterdynamics.com/en/news/resetdata-and-centuria-capital-group-launch-nvidia-powered-ai-factory-and-marketplace-in-melbourne-australia', RECHECKED),
        pue: m(1.08, 'PUE', 'estimate', 'Not published; cooling method (listed here as immersion) not confirmed', 'ResetData', 'https://www.resetdata.com.au/', RECHECKED),
        tflopsPerW: m(2.05, 'TFLOP/s per W', 'estimate', 'NVIDIA H200 cluster (NVIDIA Cloud Partner); efficiency unverified', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO),
        cleanPpaNote: 'Reuses an existing CBD building rather than a greenfield site; energy contract not published.',
        deals: [
            {
                title: 'AI-F1 launch with Centuria and NVIDIA',
                partner: 'ResetData · Centuria Capital Group · NVIDIA',
                year: '2025',
                summary: 'Joint venture with Centuria; NVIDIA H200 cluster in the Centuria-managed 818 Bourke St building on a ten-year lease. Launch competition offered about 200 billion tokens of H200 time.',
                sourceUrl: 'https://datacenterdynamics.com/en/news/resetdata-and-centuria-capital-group-launch-nvidia-powered-ai-factory-and-marketplace-in-melbourne-australia',
            },
            {
                title: '2027 AI Impact Award (A$1M service credits)',
                partner: 'ResetData',
                year: '2026–2027',
                summary: 'One winner gets A$1M of GPU training, hosting and storage credits for 12 months. Stage 1 (one A4 page) closes 20 January 2027, 5pm AEDT.',
                sourceUrl: 'https://resetdata.com.au/2027-ai-impact',
            },
        ],
        outreach: {
            contactLabel: 'ResetData Partnerships',
            contactUrl: 'https://www.resetdata.com.au/contact',
            emailHint: 'hello@resetdata.com.au',
        },
    },
    {
        id: 'macquarie_ic3',
        name: 'Macquarie Data Centres IC3 Super West',
        operator: 'Macquarie Data Centres (ASX: MAQ)',
        suburb: 'Macquarie Park · NSW',
        state: 'NSW',
        ownership: 'au_sovereign',
        cooling: 'direct_liquid',
        capacityMw: m(65, 'MW', 'official', 'Macquarie Park Intelligence Campus (IC3 East + IC3 Super West high-density AI halls)', 'Macquarie Technology Group ASX Filings', 'https://macquariedatacentres.com/'),
        pue: m(1.24, 'PUE', 'reported', 'Hybrid air + direct-to-chip liquid cooling engineered for high-density sovereign AI workloads', 'Macquarie Data Centres Specifications', 'https://macquariedatacentres.com/'),
        tflopsPerW: m(1.65, 'TFLOP/s per W', 'estimate', 'Certified Strategic sovereign colocation + direct-to-chip AI halls', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO),
        cleanPpaNote: 'Australian-listed operator pursuing NSW renewable energy procurement for IC3 Super West.',
        deals: [
            {
                title: 'IC3 Super West AI & Sovereign Government Campus Expansion',
                partner: 'Macquarie Technology Group · Australian Sovereign Tenants',
                year: '2024–2026',
                summary: 'ASD Certified Strategic Australian-owned campus built for sovereign government and high-density AI racks.',
                sourceUrl: 'https://macquariedatacentres.com/',
            },
        ],
        outreach: {
            contactLabel: 'Macquarie Data Centres Contact',
            contactUrl: 'https://macquariedatacentres.com/contact/',
            emailHint: 'enquiries@macquariedatacentres.com',
        },
    },
    {
        id: 'sharon_ai_au',
        name: 'Sharon AI GPU Cloud (Melbourne & Sydney)',
        operator: 'SharonAI Holdings, Inc. (Delaware · Nasdaq: SHAZ)',
        suburb: 'NEXTDC M3 West Footscray VIC & Sydney',
        state: 'VIC',
        // Founded in Australia and its GPUs are onshore, but the parent is a Delaware company
        // since the Dec 2025 business combination, so US law reaches it.
        ownership: 'foreign_us_cloud_act',
        cooling: 'direct_liquid',
        gameDcId: 'melbourne_sovereign',
        mapNodeId: 'dc_melb',
        capacityMw: m(3, 'MW', 'estimate', 'About 2,000 Blackwell GPUs live (1,000 B200 at NEXTDC M3 + 1,024 Blackwell Ultra in Sydney), roughly 3 MW of IT load by our arithmetic. A NEXTDC 72 MW service order is reported but unverified', 'Lenovo / iTWire; Cisco–NVIDIA–Sharon AI launch', 'https://itwire.com/business-it-news/data/lenovo-supports-major-sovereign-ai-initiative,-with-sharon-ai%E2%80%99s-melbourne-deployment-of-industry-leading-1k-b200-cluster', RECHECKED),
        pue: m(1.24, 'PUE', 'estimate', 'Hosted in NEXTDC halls; no site PUE published for its racks', 'NEXTDC Sustainability', 'https://www.nextdc.com/about-us/sustainability', RECHECKED),
        tflopsPerW: m(1.75, 'TFLOP/s per W', 'estimate', 'Pure-play modern GPU cluster fleet without legacy enterprise CPU drag', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO),
        cleanPpaNote: 'Racks sit in NEXTDC colocation; Sharon AI publishes no energy contract of its own.',
        deals: [
            {
                title: '1,000-GPU B200 cluster at NEXTDC M3',
                partner: 'Sharon AI · Lenovo (TruScale) · NEXTDC',
                year: '2025–2026',
                summary: 'Lenovo’s largest TruScale infrastructure-as-a-service engagement: a 1,000-GPU NVIDIA B200 cluster in Melbourne.',
                sourceUrl: 'https://itwire.com/business-it-news/data/lenovo-supports-major-sovereign-ai-initiative,-with-sharon-ai%E2%80%99s-melbourne-deployment-of-industry-leading-1k-b200-cluster',
            },
            {
                title: 'Secure AI factory in Sydney',
                partner: 'Sharon AI · Cisco · NVIDIA',
                year: '2026',
                summary: 'February 2026 launch of a 1,024-GPU Blackwell Ultra system sold as GPU-as-a-service.',
                sourceUrl: 'https://www.sci-tech-today.com/news/australia-sovereign-ai-factory/',
            },
            {
                title: 'Business combination into a Delaware holding company',
                partner: 'SharonAI Holdings · Roth CH Acquisition Co.',
                year: '2025–2026',
                summary: 'Closed December 2025; SharonAI Inc. became a subsidiary of Delaware-incorporated SharonAI Holdings, later listed on Nasdaq (SHAZ).',
                sourceUrl: 'https://www.businesswire.com/news/home/20251219952195/en/SHARON-AI-Completes-Business-Combination-with-Roth-CH-Acquisition-Co',
            },
        ],
        outreach: {
            contactLabel: 'Sharon AI Partnerships',
            contactUrl: 'https://www.sharonai.com/',
            emailHint: 'contact@sharonai.com',
        },
    },
    {
        id: 'vault_cloud_act',
        name: 'Vault Cloud Sovereign Government Cloud',
        operator: 'Vault Cloud (AU)',
        suburb: 'Canberra & Sydney · ACT',
        state: 'ACT',
        ownership: 'au_sovereign',
        cooling: 'direct_liquid',
        gameDcId: 'nci_canberra',
        mapNodeId: 'dc_nci',
        capacityMw: m(10, 'MW', 'reported', 'Australian-owned PROTECTED sovereign OpenStack/Kubernetes & GPU cloud footprint', 'Vault Cloud Public Sector Disclosures', 'https://vaultcloud.com.au/'),
        pue: m(1.23, 'PUE', 'reported', 'Hosted within Australian sovereign government-certified Canberra & Sydney facilities', 'Vault Cloud Sustainability', 'https://vaultcloud.com.au/'),
        tflopsPerW: m(1.5, 'TFLOP/s per W', 'estimate', 'Sovereign Australian government & critical-infrastructure GPU partitions', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO),
        cleanPpaNote: 'Canberra zones backed by ACT 100% renewable electricity supply.',
        deals: [
            {
                title: 'ASD Certified Strategic Sovereign Cloud for Government & Research',
                partner: 'Vault Cloud · Australian Public Sector',
                year: '2024–2026',
                summary: 'Australian-owned cloud operator insulated from foreign extraterritorial data-access statutes.',
                sourceUrl: 'https://vaultcloud.com.au/',
            },
        ],
        outreach: {
            contactLabel: 'Vault Cloud Enquiries',
            contactUrl: 'https://vaultcloud.com.au/contact/',
            emailHint: 'enquiries@vaultcloud.com.au',
        },
    },
    {
        id: 'dug_perth',
        name: 'DUG Technology Immersion HPC Campus',
        operator: 'DUG Technology (ASX: DUG)',
        suburb: 'West Perth · WA',
        state: 'WA',
        ownership: 'au_sovereign',
        cooling: 'immersion',
        gameDcId: 'pawsey_wa',
        mapNodeId: 'dc_pawsey',
        capacityMw: m(12, 'MW', 'estimate', 'Perth capacity not published in what we found; placeholder. A 2021 plan for a Geraldton campus was 6 MW', 'DUG Technology', 'https://dug.com/', RECHECKED),
        pue: m(1.05, 'PUE', 'estimate', 'DUG Cool immersion: company says it cuts power use by up to 51%; no audited PUE found', 'DUG Technology', 'https://dug.com/', RECHECKED),
        tflopsPerW: m(2.1, 'TFLOP/s per W', 'estimate', 'Ultra-low 1.05 PUE immersion cooling paired with dense GPU/HPC blades', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO),
        cleanPpaNote: 'Immersion cooling with no evaporative water loss; energy contract not published.',
        deals: [
            {
                title: 'HPC-as-a-service for Monash researchers',
                partner: 'DUG Technology · Monash University eResearch',
                year: '2026',
                summary: 'From February 2026 Monash researchers can use DUG’s bare-metal compute and storage service.',
                sourceUrl: 'https://www.monash.edu/researchinfrastructure/eresearch/news/accelerating-research-with-dug-hpc-as-a-service',
            },
            {
                title: 'NVIDIA H200 expansion',
                partner: 'DUG Technology · NVIDIA',
                year: '2026',
                summary: 'Reported February 2026 deployment of 82 H200 machines (about 41 PFLOP/s added); from DUG’s press coverage, not its filings.',
                sourceUrl: 'https://dug.com/download/22/hot-off-the-press/12642/dug-expands-data-centre-capacity-with-major-nvidia-h200-deployment-oil-review-middle-east.pdf',
            },
        ],
        outreach: {
            contactLabel: 'DUG Technology Contact',
            contactUrl: 'https://dug.com/contact/',
            emailHint: 'info@dug.com',
        },
    },
    {
        id: 'micron21_mel',
        name: 'Micron21 mCloud GPU (Melbourne)',
        operator: 'Micron21 (AU, privately owned)',
        suburb: 'Kilsyth South · Melbourne',
        state: 'VIC',
        ownership: 'au_sovereign',
        cooling: 'air',
        gameDcId: 'melbourne_sovereign',
        mapNodeId: 'dc_melb',
        capacityMw: m(2, 'MW', 'estimate', 'Not published; placeholder for a single-site Melbourne operator', 'Micron21', 'https://www.micron21.com/', RECHECKED),
        pue: m(1.35, 'PUE', 'estimate', 'Not published; cooling method not confirmed (listed here as air)', 'Micron21', 'https://www.micron21.com/', RECHECKED),
        tflopsPerW: m(1.4, 'TFLOP/s per W', 'estimate', 'NVIDIA H200 instances in a colocation hall; efficiency unverified', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO, RECHECKED),
        cleanPpaNote: 'Victorian grid; energy contract not published.',
        deals: [
            {
                title: 'mCloud H200, one GPU at a time, published price',
                partner: 'Micron21 · NVIDIA',
                year: '2026',
                summary: 'Single H200 instances at about A$6.08 per GPU-hour (July 2026), on hardware Micron21 owns outright under Australian ownership; the only Australian-owned provider found that publishes a current-generation GPU price.',
                sourceUrl: 'https://www.micron21.com/blog/nvidia-h200-cloud-pricing-in-australia-2026-mcloud-vs-aws-azure-google-cloud-and-neoclouds',
            },
        ],
        outreach: {
            contactLabel: 'Micron21 Sales',
            contactUrl: 'https://www.micron21.com/contact-us/',
            // From a third-party listing (Computerworld); not confirmed on micron21.com.
            emailHint: 'sales@micron21.com',
        },
    },
    {
        id: 'nextdc_s3_s4',
        name: 'NEXTDC S3 & S4 Sydney',
        operator: 'NEXTDC (ASX: NXT)',
        suburb: 'Artarmon & Horsley Park · NSW',
        state: 'NSW',
        ownership: 'au_sovereign',
        cooling: 'direct_liquid',
        capacityMw: m(380, 'MW', 'official', 'S3 (80 MW) + S4 Western Sydney (300 MW planned) Australian-listed sovereign campuses', 'NEXTDC ASX Filings', 'https://www.nextdc.com/data-centres/s3-sydney-data-centre'),
        pue: m(1.26, 'PUE', 'reported', 'Target Gen-3 liquid-ready PUE; actual load-weighted PUE not publicly audited quarterly', 'NEXTDC Sustainability', 'https://www.nextdc.com/about-us/sustainability'),
        tflopsPerW: m(1.5, 'TFLOP/s per W', 'estimate', 'Estimated AI-ready hall efficiency pending operator official TFLOP/s per W submission', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO),
        cleanPpaNote: 'NSW grid (~40% coal today) — requires new Clean PPAs to avoid extending Eraring.',
        deals: [
            {
                title: 'Horsley Park S4 300 MW Land & Power Acquisition',
                partner: 'NEXTDC · Transgrid Corridor',
                year: '2024–2026',
                summary: 'Major Western Sydney sovereign expansion site competing for Kemps Creek 500 kV substation headroom.',
                sourceUrl: 'https://www.nextdc.com/news',
            },
        ],
        outreach: {
            contactLabel: 'NEXTDC Sustainability & IR',
            contactUrl: 'https://www.nextdc.com/contact-us',
            emailHint: 'investorrelations@nextdc.com',
        },
    },
    {
        id: 'adelaide_clean_dc',
        name: 'Adelaide Clean Compute Hub (A1 / CDC)',
        operator: 'NEXTDC A1 & CDC Adelaide (AU)',
        suburb: 'Mawson Lakes / CBD · SA',
        state: 'SA',
        ownership: 'au_super_backed',
        cooling: 'direct_liquid',
        gameDcId: 'sa_renewable_dc',
        mapNodeId: 'dc_sa',
        capacityMw: m(35, 'MW', 'reported', 'South Australian colocation & defence-adjacent AI compute capacity on >70% renewable grid', 'SA Government / NEXTDC / CDC', 'https://www.nextdc.com/data-centres/a1-adelaide-data-centre'),
        pue: m(1.27, 'PUE', 'estimate', 'Estimated modern SA facility PUE pending official disclosure', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO),
        tflopsPerW: m(1.4, 'TFLOP/s per W', 'estimate', 'High-clean-grid regional cluster estimate', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO),
        cleanPpaNote: 'South Australia already runs >70% wind + solar with grid-forming big batteries.',
        deals: [
            {
                title: 'Lot Fourteen & Defence / Space Sovereign Cloud',
                partner: 'SA Government · Australian Defence Industry',
                year: '2025–2026',
                summary: 'Regional sovereign hosting leveraging South Australia’s world-leading renewable grid share.',
                sourceUrl: 'https://www.nextdc.com/data-centres/a1-adelaide-data-centre',
            },
        ],
        outreach: {
            contactLabel: 'NEXTDC / SA Digital Contact',
            contactUrl: 'https://www.nextdc.com/contact-us',
            emailHint: 'investorrelations@nextdc.com',
        },
    },
    {
        id: 'nextdc_b2_b3',
        name: 'NEXTDC B2 & SC1 (South East QLD)',
        operator: 'NEXTDC (ASX: NXT)',
        suburb: 'Fortitude Valley & Sunshine Coast · QLD',
        state: 'QLD',
        ownership: 'au_sovereign',
        cooling: 'direct_liquid',
        gameDcId: 'qld_sovereign_dc',
        mapNodeId: 'dc_seq',
        capacityMw: m(65, 'MW', 'official', 'Brisbane B2 + Sunshine Coast SC1 subsea cable landing & planned B3 sovereign capacity', 'NEXTDC ASX Releases', 'https://www.nextdc.com/data-centres/b2-brisbane-data-centre'),
        pue: m(1.27, 'PUE', 'reported', 'NABERS 5-Star Tier IV Brisbane facility with liquid-cooling-ready AI expansion', 'NEXTDC ESG / Sustainability', 'https://www.nextdc.com/about-us/sustainability'),
        tflopsPerW: m(1.45, 'TFLOP/s per W', 'estimate', 'Estimated SEQ sovereign AI rack efficiency pending operator official figures', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO),
        cleanPpaNote: 'Connected to Queensland Renewable Energy Zones (solar + pumped hydro + BESS pipeline).',
        deals: [
            {
                title: 'Sunshine Coast International Subsea Cable Landing (SC1)',
                partner: 'NEXTDC · RTI Connectivity · Sunshine Coast Council',
                year: '2024–2026',
                summary: 'Direct low-latency subsea gateway from South East Queensland to Japan, Guam, and Asia bypassing Sydney bottlenecks.',
                sourceUrl: 'https://www.nextdc.com/data-centres/sc1-sunshine-coast-data-centre',
            },
        ],
        outreach: {
            contactLabel: 'NEXTDC QLD & Sustainability',
            contactUrl: 'https://www.nextdc.com/contact-us',
            emailHint: 'investorrelations@nextdc.com',
        },
    },
    {
        id: 'airtrunk_bne1',
        name: 'Brisbane Hyperscale & Cloud Hub (SEQ)',
        operator: 'AirTrunk / Equinix / Cloud Tenants (SEQ)',
        suburb: 'Brisbane & Ipswich Corridor · QLD',
        state: 'QLD',
        ownership: 'foreign_us_cloud_act',
        cooling: 'air',
        mapNodeId: 'dc_seq',
        capacityMw: m(120, 'MW', 'estimate', 'Operating & planned commercial/hyperscale colocation footprint across South East Queensland', 'Industry DC Tracker / QLD Planning Filings', REACH_REPO),
        pue: m(1.25, 'PUE', 'estimate', 'Estimated subtropical SEQ cooling PUE pending site-level operator disclosure', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO),
        tflopsPerW: m(1.35, 'TFLOP/s per W', 'estimate', 'Mixed enterprise & foreign cloud workloads across SEQ corridor', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO),
        cleanPpaNote: 'Queensland grid remains coal-heavy (~65%) — rapid SEQ DC growth requires matching solar + BESS PPAs.',
        deals: [
            {
                title: 'South East Queensland 2032 Digital & Cloud Corridor',
                partner: 'Hyperscale & Colocation Developers · QLD Grid',
                year: '2025–2026',
                summary: 'Multi-site SEQ data-centre expansion ahead of 2032 Brisbane Games and regional AI demand.',
                sourceUrl: 'https://www.statedevelopment.qld.gov.au/',
            },
        ],
        outreach: {
            contactLabel: 'SEQ Operator Sustainability Contact',
            contactUrl: 'https://airtrunk.com/contact/',
            emailHint: 'sustainability@airtrunk.com',
        },
    },
    {
        id: 'airtrunk_syd_mel',
        name: 'AirTrunk SYD1–3 & MEL1',
        operator: 'AirTrunk (Blackstone / CPP Investments)',
        suburb: 'Huntingwood NSW & Derrimut VIC',
        state: 'NSW',
        ownership: 'foreign_us_cloud_act',
        cooling: 'air',
        mapNodeId: 'us_sydney',
        capacityMw: m(550, 'MW', 'reported', 'Largest hyperscale campus portfolio in Australia (predominantly leased to US cloud tenants)', 'AirTrunk / Blackstone A$24B Acquisition (2024)', 'https://airtrunk.com/'),
        pue: m(1.22, 'PUE', 'reported', 'Reported design PUE across hyperscale halls; tenant FLOPs/W undisclosed', 'AirTrunk Sustainability Report', 'https://airtrunk.com/sustainability/'),
        tflopsPerW: m(1.3, 'TFLOP/s per W', 'estimate', 'Mixed general cloud + AI racks; foreign-owned hyperscaler tenant workloads', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO),
        cleanPpaNote: 'Corporate PPA announcements, but large Western Sydney load draws on NSW coal-backed grid.',
        deals: [
            {
                title: 'A$24B Blackstone & CPP Investments Acquisition',
                partner: 'Blackstone · Canada Pension Plan Investments',
                year: '2024',
                summary: 'Landmark foreign private-equity buyout of Australia’s largest hyperscale data-centre platform.',
                sourceUrl: 'https://airtrunk.com/',
            },
        ],
        outreach: {
            contactLabel: 'AirTrunk Sustainability Team',
            contactUrl: 'https://airtrunk.com/contact/',
            emailHint: 'sustainability@airtrunk.com',
        },
    },
    {
        id: 'aws_azure_au',
        name: 'AWS Eastern Creek & Azure Truganina',
        operator: 'Amazon Web Services & Microsoft Azure (US)',
        suburb: 'Eastern Creek NSW & Truganina VIC',
        state: 'NSW',
        ownership: 'foreign_us_cloud_act',
        cooling: 'air',
        mapNodeId: 'us_melbourne',
        capacityMw: m(650, 'MW', 'estimate', 'Combined estimated Australian hyperscaler footprint (subject to US CLOUD Act jurisdiction)', 'Industry DC Tracker / Public Filings', REACH_REPO),
        pue: m(1.2, 'PUE', 'reported', 'Global hyperscaler fleet PUE (~1.15–1.22); Australian site-level PUE & water use largely undisclosed', 'AWS / Microsoft Sustainability Reports', 'https://sustainability.aboutamazon.com/'),
        tflopsPerW: m(1.55, 'TFLOP/s per W', 'estimate', 'Custom Trainium/GPU mix; closed-source telemetry with zero sovereign visibility', 'Nothing Up Efficiency Model (Estimate)', REACH_REPO),
        cleanPpaNote: 'Backed by partial regional PPAs; rapid AI expansion strains Kemps Creek & Sydenham substations.',
        deals: [
            {
                title: 'A$2B+ Australian Government Top-Secret Cloud Deal (AWS)',
                partner: 'AWS · Australian Signals Directorate',
                year: '2024',
                summary: '10-year federal defence cloud contract illustrating deep US hyperscaler lock-in.',
                sourceUrl: 'https://www.asd.gov.au/',
            },
            {
                title: 'Microsoft A$5B Australian Cloud & AI Expansion',
                partner: 'Microsoft · Canberra',
                year: '2023–2026',
                summary: 'Multi-year hyperscaler expansion across Sydney, Melbourne, and Canberra.',
                sourceUrl: 'https://news.microsoft.com/en-au/',
            },
        ],
        outreach: {
            contactLabel: 'AWS / Microsoft AU Public Policy',
            contactUrl: 'https://sustainability.aboutamazon.com/',
            emailHint: 'aws-au-sustainability@amazon.com',
        },
    },
];
export const AU_DC_BY_ID = Object.fromEntries(AU_DATACENTRES.map((d) => [d.id, d]));
/** Compute capacity-weighted baseline efficiency (TFLOP/s per W) for Australian-owned/super-backed fleet. */
export function computeBaselineTflopsPerW() {
    const sovereign = AU_DATACENTRES.filter((d) => d.ownership !== 'foreign_us_cloud_act');
    const totalMw = sovereign.reduce((acc, d) => acc + d.capacityMw.value, 0);
    if (totalMw <= 0)
        return 1.0;
    // Starting sovereign baseline leans heavily on legacy NCI/Pawsey + unoptimised general colocation (~1.0 TF/W)
    // while the registry weighted average reflects theoretical peak hardware potential (~1.48 TF/W).
    // We start the game at 1.00 TF/W (uncoordinated legacy software + mixed air/liquid) so coordination & software matter!
    return 1.0;
}
/** Capacity-weighted average of the registry's current estimated TFLOP/s per W across all AU sovereign/super DCs. */
export function registryWeightedTflopsPerW() {
    const sovereign = AU_DATACENTRES.filter((d) => d.ownership !== 'foreign_us_cloud_act');
    const totalMw = sovereign.reduce((acc, d) => acc + d.capacityMw.value, 0);
    if (totalMw <= 0)
        return 1.0;
    const weighted = sovereign.reduce((acc, d) => acc + d.capacityMw.value * d.tflopsPerW.value, 0) / totalMw;
    return Math.round(weighted * 100) / 100;
}
export function buildDcIssueUrl(dc) {
    const params = new URLSearchParams({
        template: 'dc-efficiency.yml',
        title: `[AU DC Data] ${dc.name} (${dc.state}) — Official PUE / TFLOPs per W`,
        facility: `${dc.id} (${dc.name})`,
    });
    return `${REACH_REPO}/issues/new?${params.toString()}`;
}
export function buildDcOutreachLetter(dc) {
    const isLocal = dc.ownership !== 'foreign_us_cloud_act';
    const poolParagraph = isLocal
        ? `\nWe are also coordinating a proposed A$2M Australian Sovereign Compute Pool (A$1M from NRF co-investors matched 1:1 by the National Reconstruction Fund) to train 55–200+ Australian 1B models using Nothing Up’s Ends of Inventions Labs open training stack. Partnering Australian data centres that contribute off-peak / solar-surplus GPU hours capture this next wave of local AI startups early and earn an official Ends of Inventions Efficiency Rating (measured TFLOP/s per W) published in datacentres/au.json.\n`
        : '';
    return `Subject: Request for official PUE & AI compute efficiency (TFLOP/s per W) figures — ${dc.name}

Hello ${dc.operator} team,

I am a member of the Australian public using Masaq’s Reach (powered by the open, citation-enforced dataset at ${REACH_REPO}).

Currently, ${dc.name} (${dc.suburb}) is listed with:
- Capacity: ${dc.capacityMw.value} ${dc.capacityMw.unit} (${dc.capacityMw.kind})
- PUE: ${dc.pue.value} (${dc.pue.kind})
- Estimated AI Efficiency: ${dc.tflopsPerW.value} ${dc.tflopsPerW.unit} (${dc.tflopsPerW.kind})

Because Australia’s grid and clean-energy capacity are finite, maximising TFLOP/s per watt is critical so we can build sovereign AI without overloading substations or extending coal plants.
${poolParagraph}
If you would like to replace these estimates with official figures — or partner on Ends of Inventions efficiency benchmarking, clean PPAs, or sovereign startup compute — you can submit a quick update directly at:
${buildDcIssueUrl(dc)}

Thank you for helping improve public transparency on Australian AI infrastructure.

Kind regards,
An Australian player & citizen`;
}
