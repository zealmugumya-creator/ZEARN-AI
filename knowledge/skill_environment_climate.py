"""
skill_environment_climate.py
─────────────────────────────
Deep environment and climate knowledge for your AI.
Covers: Climate science, sustainability, ecology,
        renewable energy, environmental policy, conservation.
No external dependencies.
"""

# ═══════════════════════════════════════════════════
#  SECTION 1 — CLIMATE SCIENCE
# ═══════════════════════════════════════════════════

CLIMATE_SCIENCE = {
    "Greenhouse_Effect": {
        "Mechanism":        "Solar radiation passes through atmosphere. Earth absorbs and re-emits as infrared. GHGs trap infrared, warming surface.",
        "Natural_GHGs":     "Water vapour (most powerful), CO₂, CH₄, N₂O, O₃.",
        "Enhanced_Effect":  "Human emissions amplify natural effect, raising global temperatures.",
        "Pre_Industrial_CO2":"~280 ppm",
        "Current_CO2":      "~420+ ppm (2023). Highest in 800,000 years from ice core records.",
        "Key_GHGs_Human": {
            "CO2":          "Fossil fuels, deforestation. 76% of GHG emissions. Persists centuries.",
            "Methane_CH4":  "Agriculture (livestock, rice), fossil fuels, landfill. ~86× CO₂ over 20yr.",
            "N2O":          "Agriculture (fertilisers). ~265× CO₂ over 100yr.",
            "F_gases":      "Industrial processes. Very high GWP. Long lifetimes.",
        }
    },
    "Climate_vs_Weather": {
        "Weather":          "Atmospheric conditions over days/weeks at a location.",
        "Climate":          "Average weather patterns over 30 years across a region.",
        "Climate_Change":   "Long-term shift in global temperatures and weather patterns.",
    },
    "Observed_Changes": {
        "Temperature":      "~1.1°C warming above pre-industrial (1850-1900) average by 2023.",
        "Sea_Level":        "~20cm rise since 1900. Accelerating. Thermal expansion + ice melt.",
        "Arctic_Ice":       "Summer sea ice declining ~13% per decade. Record lows regularly.",
        "Glaciers":         "Mass loss accelerating worldwide.",
        "Ocean_Heat":       "90%+ of excess heat goes into oceans. Ocean acidification.",
        "Extreme_Events":   "Heatwaves more frequent/intense. Flooding. More intense hurricanes.",
        "Biodiversity":     "Range shifts, timing changes, extinction risk increasing.",
    },
    "Climate_Projections": {
        "1_5C":             "IPCC: avoid worst impacts. Coral reef loss 70-90%. Requires near-zero emissions by 2050.",
        "2C":               "Coral reefs >99% lost. More extreme heat events. Coastal flooding.",
        "3C_plus":           "Severe and widespread impacts. Many areas uninhabitable. Major food insecurity.",
        "Tipping_Points": {
            "Greenland_Ice": "~1.5-2°C threshold. Eventual 7m sea level rise.",
            "West_Antarctic":"~1.5-2°C threshold. 3-5m sea level rise.",
            "Amazon_Dieback":"~3-4°C. Savannification. Major carbon release.",
            "AMOC_Collapse": "Atlantic circulation slowdown. European cooling. Disrupted monsoons.",
            "Permafrost":    "Carbon release loop. Siberia, Canada, Alaska.",
        }
    },
    "Carbon_Budget": {
        "Definition":       "Total CO₂ that can be emitted while limiting warming to a temperature target.",
        "Remaining_1_5C":   "~380 GtCO₂ from 2024 (50% chance). Current emissions ~40 GtCO₂/yr.",
        "Net_Zero":         "Balance emissions with removals. Required by ~2050 for 1.5°C.",
        "Carbon_Neutral":   "Offsetting all emissions produced.",
        "Negative_Emissions":"Removing more CO₂ than emitting. CDR technologies needed.",
    },
    "Attribution_Science":  "Can now statistically attribute extreme weather events to climate change. World Weather Attribution.",
    "IPCC":                 "Intergovernmental Panel on Climate Change. Synthesises scientific literature. Reports every 5-7 years.",
}

# ═══════════════════════════════════════════════════
#  SECTION 2 — RENEWABLE ENERGY
# ═══════════════════════════════════════════════════

RENEWABLE_ENERGY = {
    "Solar": {
        "PV_Photovoltaic":  "Converts sunlight directly to electricity. Silicon solar cells.",
        "CSP":              "Concentrating Solar Power. Mirrors focus heat to turbine. Thermal storage possible.",
        "Capacity_Factor":  "15-25% utility solar. 20-30% optimum locations.",
        "Cost_Trend":        "90% cost reduction since 2010. Now cheapest electricity ever in many regions.",
        "Challenges":       ["Intermittency","Land use","Grid integration","End-of-life panels"],
        "LCOE_2023":        "~$30-40/MWh utility solar (sunny regions). Competitive with everything.",
        "Record_Efficiency":"~29% commercial silicon cells. Lab cells >40% with multi-junction.",
    },
    "Wind": {
        "Onshore":          "Most cost-effective renewable. ~30-45% capacity factor.",
        "Offshore":         "Higher capacity factor (40-60%). More consistent. Higher cost but falling.",
        "Capacity_Factor":  "~35% average onshore. ~45-50% offshore.",
        "Cost_Trend":        "80% cost reduction since 2010.",
        "Challenges":       ["Visual/noise impact (onshore)","Bird and bat mortality","Grid integration","Intermittency"],
        "Largest":          "Hornsea Project 3 (UK). 2.9GW offshore.",
    },
    "Hydro": {
        "Description":      "Oldest renewable. Dam water flow drives turbines.",
        "Capacity_Factor":  "~40-60%. Dispatchable — can control output.",
        "Pumped_Hydro":     "Largest form of energy storage. Pump water uphill when cheap, release when needed.",
        "Challenges":       ["Ecosystem disruption","Displacement of communities","Siltation","Limited new sites"],
        "Provides":         "~16% of global electricity. ~60% of renewables.",
    },
    "Nuclear": {
        "Fission":          "Uranium/plutonium split releases heat. Not renewable but low-carbon.",
        "Capacity_Factor":  "90%+. Most reliable electricity source.",
        "Emissions":        "~12g CO₂/kWh lifecycle. Similar to wind. Far below fossil fuels.",
        "Challenges":       ["High capital cost","Long build times","Waste disposal","Public perception","Proliferation"],
        "SMR":              "Small Modular Reactors. Factory-built. Lower cost potential. NuScale, Rolls-Royce.",
        "Fusion":           "ITER project. Net energy from fusion achieved (NIF 2022). Commercial ~2040s+.",
    },
    "Hydrogen": {
        "Green":            "Electrolysis using renewable electricity. Zero emissions. Future fuel.",
        "Blue":             "Natural gas + CCS. Low-carbon but not zero.",
        "Grey":             "Natural gas without CCS. Most current hydrogen. High emissions.",
        "Uses":             ["Hard-to-decarbonise industry (steel, chemicals)","Long-distance transport","Seasonal storage"],
        "Challenges":       ["Cost of green H₂","Storage (low density)","Infrastructure","Efficiency losses"],
        "Colours_Summary":  "Green = best. Blue = transitional. Grey = current status quo.",
    },
    "Energy_Storage": {
        "Li_Ion_Batteries": "Dominant. Falling costs. EVs + grid. 4-hour duration typical.",
        "Flow_Batteries":   "Longer duration. Vanadium redox. Good for grid storage.",
        "Pumped_Hydro":     "~90% of global storage capacity. Very long duration.",
        "Compressed_Air":   "CAES. Store air in caverns. Low efficiency.",
        "Gravity":          "Raise heavy weights. Gravitricity. Niche.",
        "Thermal":          "Store heat/cold. Molten salt (CSP). Building thermal mass.",
        "Green_Hydrogen":   "Seasonal storage. Very long duration but low round-trip efficiency.",
    },
    "Global_Energy_Mix": {
        "Current_2023":     {"Fossil_Fuels":"~80%","Nuclear":"~4%","Renewables":"~16%"},
        "Electricity_2023": {"Renewables":"~30%","Coal":"~36%","Gas":"~23%","Nuclear":"~10%"},
        "Targets":          "IEA Net Zero: 90% clean electricity by 2050. Triple renewables by 2030.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 3 — ECOLOGY AND BIODIVERSITY
# ═══════════════════════════════════════════════════

ECOLOGY = {
    "Ecosystem_Services": {
        "Provisioning":     "Food, fresh water, timber, fibre, medicines.",
        "Regulating":       "Climate regulation, flood control, water purification, pollination.",
        "Cultural":         "Recreation, spiritual, aesthetic, educational.",
        "Supporting":       "Nutrient cycling, soil formation, primary production.",
        "Economic_Value":   "Global ecosystem services estimated ~$125-145 trillion/year (>global GDP).",
    },
    "Biodiversity_Crisis": {
        "Sixth_Mass_Extinction":"Current extinction rate 100-1000× background. Anthropocene.",
        "IPBES_2019":       "1 million species threatened with extinction.",
        "Key_Threats":      ["Habitat loss (primary)","Overexploitation","Invasive species",
                             "Pollution","Climate change","Disease"],
        "Habitat_Loss":     "Agriculture expansion #1 driver. 50% of habitable land now farmland.",
        "Living_Planet":    "WWF: 69% average decline in monitored wildlife populations since 1970.",
    },
    "Key_Ecosystems": {
        "Tropical_Rainforest":"50% of all species on 6% of land. Amazon, Congo, SE Asia.",
        "Coral_Reefs":      "25% of marine species. Most biodiverse marine habitat. Bleaching crisis.",
        "Wetlands":         "Carbon sinks. Flood control. Water filtration. Lost 35% since 1970.",
        "Grasslands":       "Largest terrestrial biome. Soil carbon storage. Agriculture pressure.",
        "Boreal_Forest":    "Second largest biome. Massive carbon store. Slow recovery if logged.",
        "Deep_Ocean":       "Mostly unexplored. Covers 95% of liveable space on Earth.",
        "Peatlands":        "3% of land but stores twice as much carbon as all forests. Drained for agriculture.",
    },
    "Conservation_Approaches": {
        "Protected_Areas":  "National parks, marine reserves. Currently 17% land, 8% ocean.",
        "30x30":            "CBD: 30% land and ocean protected by 2030.",
        "Rewilding":        "Restore natural processes. Reintroduce apex predators. Trophic cascades.",
        "Corridor":         "Connect fragmented habitats. Allow species movement.",
        "Ex_Situ":          "Zoos, seed banks, gene banks. Safety net.",
        "Community":        "Local communities as conservation partners. Most effective long-term.",
        "Payment_Ecosystem":"Pay landowners for ecosystem services.",
        "CITES":            "Convention on International Trade in Endangered Species.",
        "IUCN_Red_List":    "Extinction risk assessment: EX, EW, CR, EN, VU, NT, LC, DD.",
    },
    "Planetary_Boundaries": {
        "Definition":       "9 Earth system processes with boundaries humanity must not cross.",
        "Already_Exceeded": ["Climate change","Biosphere integrity","Biogeochemical flows (N,P)","Land-system change","Novel entities (chemicals, plastics)"],
        "Within_Boundary":  ["Stratospheric ozone","Ocean acidification (at risk)"],
        "Freshwater":       "Assessment updated — now exceeded.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 4 — SUSTAINABILITY
# ═══════════════════════════════════════════════════

SUSTAINABILITY = {
    "Definitions": {
        "Brundtland":       "'Development that meets needs of present without compromising ability of future generations to meet their own needs.' 1987.",
        "Triple_Bottom_Line":"People, Planet, Profit. Elkington 1994.",
        "Circular_Economy": "Eliminate waste and pollution. Circulate products/materials. Regenerate nature.",
        "Doughnut_Economics":"Kate Raworth. Social foundation + ecological ceiling. Safe and just space.",
        "Degrowth":         "Planned reduction of economic activity in rich countries to reduce environmental impact.",
        "Green_Growth":     "Economic growth decoupled from environmental damage. Mainstream policy.",
    },
    "Circular_Economy_Principles": {
        "Design_Out_Waste": "Design products for disassembly, repair, reuse.",
        "Keep_in_Use":      "Product → reuse → repair → remanufacture → recycle.",
        "Regenerate":       "Return biological materials to biosphere. Composting.",
        "System_Thinking":  "Optimise the whole system, not individual parts.",
        "Linear_vs_Circular":"Take-make-dispose vs restorative loops.",
    },
    "Net_Zero_Pathways": {
        "Energy":           "Electrify everything. Decarbonise electricity. Efficiency.",
        "Transport":        "EVs for road. Green hydrogen for shipping/aviation.",
        "Buildings":        "Heat pumps. Insulation. Deep retrofits.",
        "Industry":         "Steel (green hydrogen/electric arc). Cement (low-carbon). Chemicals.",
        "Agriculture":      "Reduce meat/dairy. Precision agriculture. Regenerative farming.",
        "Land_Use":         "Halt deforestation. Restore peatlands/mangroves. Reforestation.",
        "CDR":              "Carbon Dioxide Removal. Afforestation, BECCS, DACCS, enhanced weathering.",
    },
    "ESG_Investing": {
        "E_Environmental":  "Climate, biodiversity, water, waste, pollution.",
        "S_Social":         "Labour rights, supply chain, community, diversity.",
        "G_Governance":     "Board structure, executive pay, transparency, corruption.",
        "Challenges":       ["Greenwashing risk","Inconsistent standards","Data quality","Tradeoffs between E,S,G"],
        "Frameworks":       ["GRI (Global Reporting Initiative)","TCFD (climate risk disclosure)",
                             "SASB","CSRD (EU)","ISSB (global baseline)"],
        "Impact_Investing": "Intentional positive impact alongside financial return.",
    },
    "Carbon_Pricing": {
        "Carbon_Tax":       "Fixed price on carbon emissions. Revenue can fund green transition.",
        "ETS":              "Emissions Trading System. Cap on total emissions. Permit market. EU ETS.",
        "Carbon_Offsets":   "Credits for emission reductions elsewhere. Quality varies hugely.",
        "CORSIA":           "Carbon offsetting for international aviation. ICAO.",
        "Social_Cost":      "Estimated damage from 1 tonne CO₂. US estimate: ~$190/tonne.",
        "Current_Prices":   "EU ETS ~€50-65/tonne. Far below social cost.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 5 — ENVIRONMENTAL POLICY
# ═══════════════════════════════════════════════════

ENVIRONMENTAL_POLICY = {
    "Key_Agreements": {
        "Paris_Agreement": {
            "adopted":      "2015. COP21.",
            "goal":         "Limit warming to well below 2°C, pursue 1.5°C.",
            "mechanism":    "NDCs — Nationally Determined Contributions. Ratchet mechanism.",
            "legal_status": "Nationally determined commitments — not legally binding targets.",
            "parties":      "195 parties. USA rejoined 2021.",
        },
        "Kyoto_Protocol":   "1997. Binding targets for developed countries. No US/China.",
        "Montreal_Protocol":"1987. Phase out ozone-depleting substances. CFCs, HCFCs. Great success — ozone recovering.",
        "CBD":              "Convention on Biological Diversity. Kunming-Montreal Global Biodiversity Framework 2022. 30×30.",
        "UNCLOS":           "UN Convention on Law of the Sea. Ocean governance.",
        "Basel_Convention": "Control transboundary movement of hazardous waste.",
        "Rotterdam_Chem":   "Prior informed consent for hazardous chemicals in trade.",
        "Stockholm_POPs":   "Persistent Organic Pollutants. Eliminate 12 'dirty dozen' chemicals.",
    },
    "Climate_Finance": {
        "$100bn_Pledge":    "Developed countries pledged $100bn/yr to developing nations by 2020. Missed.",
        "Loss_and_Damage":  "Compensation for climate impacts beyond adaptation. COP27 fund agreed.",
        "Green_Climate_Fund":"UN mechanism to fund developing country climate action.",
        "Just_Transition":  "Support for workers and communities dependent on fossil fuel industries.",
        "Adaptation_Finance":"Far less than mitigation finance. Growing recognition needed.",
    },
    "Pollution_Types": {
        "Air":              "PM2.5, NOx, SO₂, ground-level O₃. 7M deaths/year (WHO). Fossil fuels primary.",
        "Water":            "Agricultural runoff (N,P), plastics, heavy metals, pharmaceuticals.",
        "Soil":             "Pesticides, heavy metals, plastic. Affects food security.",
        "Plastic":          "8M tonnes/year enters ocean. Microplastics in food, water, air, human blood.",
        "Light":            "Disrupts ecosystems, human sleep. Dark sky reserves.",
        "Noise":            "Urban and ocean noise. Wildlife communication disruption.",
        "Chemical":         "PFAS (forever chemicals), endocrine disruptors. Planetary boundary exceeded.",
    },
    "Environmental_Justice": {
        "Definition":       "Equitable distribution of environmental benefits and burdens.",
        "Disproportionate": "Low-income and minority communities bear more pollution burden.",
        "Global_Equity":    "Least responsible countries (Africa, small islands) most vulnerable.",
        "Intergenerational":"Future generations bear costs of current emissions.",
        "Rights_of_Nature": "Growing legal recognition (Ecuador constitution, Whanganui River NZ).",
    }
}

def run(query: str) -> str:
    import json
    q = query.lower()

    if "greenhouse" in q or "co2" in q or "climate science" in q or "warming" in q:
        if "tipping" in q:
            return json.dumps(CLIMATE_SCIENCE["Climate_Projections"]["Tipping_Points"], indent=2)
        if "projection" in q or "future" in q or "degree" in q:
            return json.dumps(CLIMATE_SCIENCE["Climate_Projections"], indent=2)
        if "ghg" in q or "gas" in q or "emission" in q:
            return json.dumps(CLIMATE_SCIENCE["Greenhouse_Effect"]["Key_GHGs_Human"], indent=2)
        if "observed" in q or "change" in q or "impact" in q:
            return json.dumps(CLIMATE_SCIENCE["Observed_Changes"], indent=2)
        if "carbon budget" in q:
            return json.dumps(CLIMATE_SCIENCE["Carbon_Budget"], indent=2)
        return json.dumps(CLIMATE_SCIENCE["Greenhouse_Effect"], indent=2)

    if "solar" in q or "wind" in q or "renewable" in q or "energy" in q:
        if "solar" in q:
            return json.dumps(RENEWABLE_ENERGY["Solar"], indent=2)
        if "wind" in q:
            return json.dumps(RENEWABLE_ENERGY["Wind"], indent=2)
        if "nuclear" in q:
            return json.dumps(RENEWABLE_ENERGY["Nuclear"], indent=2)
        if "hydrogen" in q:
            return json.dumps(RENEWABLE_ENERGY["Hydrogen"], indent=2)
        if "storage" in q or "battery" in q:
            return json.dumps(RENEWABLE_ENERGY["Energy_Storage"], indent=2)
        if "mix" in q or "global" in q:
            return json.dumps(RENEWABLE_ENERGY["Global_Energy_Mix"], indent=2)
        return json.dumps({k: RENEWABLE_ENERGY[k].get("Cost_Trend","") or
                           RENEWABLE_ENERGY[k].get("Description","")
                           for k in RENEWABLE_ENERGY if k not in ["Global_Energy_Mix"]}, indent=2)

    if "biodiversity" in q or "ecosystem" in q or "conservation" in q or "species" in q:
        if "service" in q:
            return json.dumps(ECOLOGY["Ecosystem_Services"], indent=2)
        if "crisis" in q or "extinction" in q or "threat" in q:
            return json.dumps(ECOLOGY["Biodiversity_Crisis"], indent=2)
        if "conservation" in q:
            return json.dumps(ECOLOGY["Conservation_Approaches"], indent=2)
        if "planetary" in q or "boundary" in q:
            return json.dumps(ECOLOGY["Planetary_Boundaries"], indent=2)
        if "ecosystem" in q and "key" in q or "rainforest" in q or "reef" in q:
            return json.dumps(ECOLOGY["Key_Ecosystems"], indent=2)
        return json.dumps(ECOLOGY["Biodiversity_Crisis"], indent=2)

    if "sustainab" in q or "circular" in q or "net zero" in q or "esg" in q:
        if "circular" in q:
            return json.dumps(SUSTAINABILITY["Circular_Economy_Principles"], indent=2)
        if "net zero" in q or "pathway" in q or "decarbonis" in q:
            return json.dumps(SUSTAINABILITY["Net_Zero_Pathways"], indent=2)
        if "esg" in q or "investing" in q:
            return json.dumps(SUSTAINABILITY["ESG_Investing"], indent=2)
        if "carbon price" in q or "carbon tax" in q or "ets" in q:
            return json.dumps(SUSTAINABILITY["Carbon_Pricing"], indent=2)
        return json.dumps(SUSTAINABILITY["Definitions"], indent=2)

    if "paris" in q or "cop" in q or "agreement" in q or "policy" in q:
        if "paris" in q:
            return json.dumps(ENVIRONMENTAL_POLICY["Key_Agreements"]["Paris_Agreement"], indent=2)
        if "pollut" in q:
            return json.dumps(ENVIRONMENTAL_POLICY["Pollution_Types"], indent=2)
        if "justice" in q or "equity" in q:
            return json.dumps(ENVIRONMENTAL_POLICY["Environmental_Justice"], indent=2)
        if "finance" in q:
            return json.dumps(ENVIRONMENTAL_POLICY["Climate_Finance"], indent=2)
        return json.dumps({k: (v["goal"] if isinstance(v,dict) and "goal" in v else v)
                           for k,v in ENVIRONMENTAL_POLICY["Key_Agreements"].items()}, indent=2)

    return ("Environment & climate knowledge ready. Try:\n"
            "  • 'greenhouse effect climate science'\n"
            "  • 'climate tipping points'\n"
            "  • 'observed climate changes'\n"
            "  • 'carbon budget'\n"
            "  • 'solar energy'\n"
            "  • 'nuclear energy'\n"
            "  • 'hydrogen green energy'\n"
            "  • 'energy storage batteries'\n"
            "  • 'biodiversity crisis'\n"
            "  • 'ecosystem services'\n"
            "  • 'conservation approaches'\n"
            "  • 'planetary boundaries'\n"
            "  • 'net zero pathways'\n"
            "  • 'circular economy'\n"
            "  • 'ESG investing'\n"
            "  • 'Paris Agreement climate policy'\n"
            "  • 'pollution types'\n"
            "  • 'environmental justice'")

if __name__ == "__main__":
    print("Climate sections:", list(CLIMATE_SCIENCE.keys()))
    print("Renewables:", list(RENEWABLE_ENERGY.keys()))
    print("Conservation approaches:", len(ECOLOGY["Conservation_Approaches"]))
    print("Net zero pathways:", list(SUSTAINABILITY["Net_Zero_Pathways"].keys()))
