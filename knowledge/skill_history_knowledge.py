"""
skill_history_knowledge.py
──────────────────────────
Deep history and world knowledge for your AI.
Covers: World history timelines, civilisations, major events,
        geography, economics, political systems, philosophy.
No external dependencies.
"""

# ═══════════════════════════════════════════════════
#  SECTION 1 — ANCIENT CIVILISATIONS
# ═══════════════════════════════════════════════════

ANCIENT_CIVILISATIONS = {
    "Mesopotamia": {
        "period":      "c.3500–539 BCE",
        "location":    "Tigris-Euphrates valley (modern Iraq)",
        "peoples":     ["Sumerians","Akkadians","Babylonians","Assyrians"],
        "achievements":["First writing (cuneiform, c.3200 BCE)","Code of Hammurabi (c.1754 BCE)",
                        "First cities (Uruk, Ur)","Mathematics (base-60 system)","Astronomy"],
        "key_events":  ["Sargon of Akkad unites Mesopotamia c.2334 BCE",
                        "Hammurabi's Babylon c.1792 BCE","Assyrian Empire 911–612 BCE",
                        "Neo-Babylonian Empire 626–539 BCE","Persian conquest 539 BCE"],
    },
    "Ancient_Egypt": {
        "period":      "c.3100–30 BCE",
        "periods":     {"Old_Kingdom":"2686–2181 BCE. Pyramids built.",
                        "Middle_Kingdom":"2055–1650 BCE. Literary golden age.",
                        "New_Kingdom":"1550–1070 BCE. Empire expansion. Ramesses II."},
        "achievements":["Hieroglyphics","Pyramids of Giza","Mummification","Advanced medicine",
                        "Calendar (365 days)","Papyrus"],
        "key_figures": ["Narmer (unification)","Khufu (Great Pyramid)","Hatshepsut (female pharaoh)",
                        "Akhenaten (monotheism)","Ramesses II","Cleopatra VII"],
    },
    "Ancient_Greece": {
        "period":      "c.800–146 BCE",
        "city_states": ["Athens (democracy)","Sparta (militarism)","Corinth","Thebes"],
        "periods":     {"Archaic":"800–480 BCE","Classical":"480–323 BCE","Hellenistic":"323–31 BCE"},
        "achievements":["Democracy (Athens, 508 BCE)","Philosophy (Socrates, Plato, Aristotle)",
                        "Olympic Games (776 BCE)","Drama (tragedy and comedy)",
                        "Mathematics (Euclid, Pythagoras)","Science (Archimedes, Hippocrates)"],
        "key_events":  ["Persian Wars 499–449 BCE","Peloponnesian War 431–404 BCE",
                        "Alexander the Great 336–323 BCE","Roman conquest 146 BCE"],
    },
    "Roman_Empire": {
        "period":      "753 BCE–476 CE (Western)",
        "phases":      {"Kingdom":"753–509 BCE","Republic":"509–27 BCE","Empire":"27 BCE–476 CE"},
        "achievements":["Roman law (foundation of Western legal systems)","Latin language",
                        "Roads, aqueducts, concrete","Spread of Christianity","12 Tables (450 BCE)"],
        "key_figures": ["Julius Caesar","Augustus","Nero","Marcus Aurelius","Constantine","Justinian"],
        "fall_causes": ["Military overextension","Economic strain","Political instability",
                        "Germanic invasions","Population decline","Rise of Christianity (debated)"],
    },
    "China_Ancient": {
        "dynasties":   {"Shang":"1600–1046 BCE. Oracle bones, bronze.","Zhou":"1046–256 BCE. Confucius.",
                        "Qin":"221–206 BCE. First unified empire. Great Wall begun.",
                        "Han":"206 BCE–220 CE. Silk Road. Paper invented.",
                        "Tang":"618–907 CE. Golden age of poetry and art.",
                        "Song":"960–1279 CE. Printing, gunpowder, compass.",
                        "Ming":"1368–1644 CE. Great Wall completed. Forbidden City.",
                        "Qing":"1644–1912 CE. Last dynasty."},
        "achievements":["Paper (105 CE)","Printing (868 CE)","Gunpowder (9th c)","Compass",
                        "Silk production","Civil service examinations","Porcelain"],
    },
    "Islamic_Golden_Age": {
        "period":      "c.750–1258 CE",
        "centre":      "Baghdad (House of Wisdom)",
        "achievements":["Algebra (al-Khwarizmi)","Optics (Ibn al-Haytham)","Medicine (Ibn Sina/Avicenna)",
                        "Astronomy","Philosophy","Translation of Greek texts",
                        "Numerals (Hindu-Arabic system to Europe)","Coffee"],
        "end":         "Mongol sack of Baghdad 1258 CE",
    },
}

# ═══════════════════════════════════════════════════
#  SECTION 2 — WORLD HISTORY TIMELINE
# ═══════════════════════════════════════════════════

WORLD_HISTORY_TIMELINE = {
    "Pre_History":  "c.200,000 BCE: Homo sapiens emerges in Africa. c.70,000 BCE: Migration out of Africa. c.10,000 BCE: Agricultural revolution (Fertile Crescent).",
    "Bronze_Age":   "c.3000–1200 BCE: Writing, cities, trade networks, metallurgy.",
    "Axial_Age":    "c.800–200 BCE: Buddha, Confucius, Zoroaster, Greek philosophy — simultaneous philosophical flowering.",
    "Classical_Era":"500 BCE–500 CE: Greece, Rome, Han China, Maurya India, Parthian Persia.",
    "Post_Classical":"500–1500 CE: Islamic expansion, Tang/Song China, Byzantine Empire, Crusades, Mongol Empire, Black Death.",
    "Early_Modern": "1500–1800: Age of Exploration, Reformation, Scientific Revolution, Enlightenment, Atlantic slave trade.",
    "Modern":       "1800–1945: Industrial Revolution, nationalism, imperialism, World Wars I & II.",
    "Contemporary": "1945–present: Cold War, decolonisation, globalisation, digital revolution, climate crisis.",
    "Key_Turning_Points": {
        "c.10000 BCE":  "Neolithic Revolution — farming replaces hunter-gathering.",
        "3200 BCE":     "Writing invented (Sumeria).",
        "776 BCE":      "First Olympic Games.",
        "508 BCE":      "Athenian democracy established.",
        "33 CE":        "Crucifixion of Jesus of Nazareth.",
        "622 CE":       "Muhammad's Hijra — start of Islamic calendar.",
        "1066":         "Norman conquest of England.",
        "1215":         "Magna Carta signed.",
        "1347":         "Black Death reaches Europe — kills ~30–60% of population.",
        "1439":         "Gutenberg's printing press.",
        "1492":         "Columbus reaches Americas.",
        "1517":         "Martin Luther's 95 Theses — Protestant Reformation.",
        "1543":         "Copernicus: heliocentric model.",
        "1687":         "Newton's Principia Mathematica.",
        "1776":         "American Declaration of Independence.",
        "1789":         "French Revolution begins.",
        "1859":         "Darwin's On the Origin of Species.",
        "1865":         "US Civil War ends. Slavery abolished.",
        "1903":         "Wright Brothers' first flight.",
        "1914–1918":    "World War I — 17 million dead.",
        "1917":         "Russian Revolution — Soviet Union founded.",
        "1939–1945":    "World War II — 70–85 million dead. Holocaust. Nuclear bomb.",
        "1945":         "UN founded. Cold War begins.",
        "1947":         "Indian independence. Partition.",
        "1948":         "State of Israel founded. Universal Declaration of Human Rights.",
        "1957":         "Sputnik launched — Space Age begins.",
        "1969":         "Moon landing (Apollo 11).",
        "1989":         "Berlin Wall falls. Cold War ends.",
        "1991":         "Soviet Union dissolves. WWW invented (Tim Berners-Lee).",
        "2001":         "9/11 attacks. War on Terror.",
        "2008":         "Global financial crisis.",
        "2020":         "COVID-19 pandemic.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 3 — POLITICAL SYSTEMS
# ═══════════════════════════════════════════════════

POLITICAL_SYSTEMS = {
    "Democracy": {
        "definition":  "Government by the people, directly or through representatives.",
        "types": {
            "Direct":       "Citizens vote directly on laws (ancient Athens, Swiss referenda).",
            "Representative":"Elected officials make decisions (most modern democracies).",
            "Constitutional":"Democracy constrained by constitution and rule of law.",
            "Liberal":      "Rights and freedoms protected, checks and balances.",
            "Social":       "Democratic government with strong social safety net.",
            "Deliberative": "Emphasises reasoned public discussion.",
        },
        "key_features":["Free and fair elections","Civil liberties","Rule of law",
                        "Separation of powers","Free press","Minority rights"],
        "examples":    ["USA (federal republic)","UK (parliamentary)","Switzerland (direct elements)","Germany"],
    },
    "Authoritarianism": {
        "definition":  "Concentrated power, limited political freedoms.",
        "types": {
            "Autocracy":    "Single person rules with unlimited power.",
            "Oligarchy":    "Small group rules.",
            "Theocracy":    "Religious leaders govern (Iran, Vatican).",
            "Military_Junta":"Military controls government.",
            "Single_Party": "One party dominates (China, Cuba, North Korea).",
        },
    },
    "Economic_Systems": {
        "Capitalism":      "Private ownership, market-based. USA, most of Europe.",
        "Socialism":       "State/collective ownership, planned or mixed economy.",
        "Communism":       "No private property, classless society. Marxist theory.",
        "Mixed_Economy":   "Combination of market and state intervention. Most modern states.",
        "Welfare_State":   "Government provides social services (healthcare, education, pensions).",
        "Neoliberalism":   "Free market emphasis, privatisation, deregulation. 1980s onward.",
        "Keynesianism":    "Government spending to stimulate economy. Post-WWII consensus.",
    },
    "International_Relations": {
        "Realism":         "States pursue power and security in anarchic system.",
        "Liberalism":      "Cooperation possible through institutions and interdependence.",
        "Constructivism":  "Ideas and norms shape state behaviour.",
        "Marxism_IR":      "Class struggle and economic interests drive state behaviour.",
        "Key_Organisations":["UN (1945)","NATO (1949)","EU (1993)","WTO (1995)","IMF","World Bank","G7","G20"],
        "Diplomacy_Types": ["Bilateral","Multilateral","Track 1 (official)","Track 2 (unofficial)",
                            "Coercive diplomacy","Public diplomacy"],
    },
}

# ═══════════════════════════════════════════════════
#  SECTION 4 — PHILOSOPHY
# ═══════════════════════════════════════════════════

PHILOSOPHY = {
    "Branches": {
        "Epistemology":      "Theory of knowledge. What can we know? How?",
        "Ontology":          "Nature of being and existence.",
        "Metaphysics":       "Fundamental nature of reality.",
        "Ethics":            "Moral philosophy. What is right and wrong?",
        "Political_Philosophy":"Justice, rights, legitimate authority.",
        "Philosophy_of_Mind":"Nature of consciousness and mental states.",
        "Logic":             "Principles of valid reasoning.",
        "Aesthetics":        "Nature of beauty and art.",
        "Philosophy_of_Science":"Foundations and methods of science.",
        "Philosophy_of_Language":"Meaning, reference, speech acts.",
    },
    "Major_Ethical_Theories": {
        "Consequentialism": {
            "core":     "Right action is that which produces best outcomes.",
            "Utilitarianism":"Greatest happiness for greatest number (Bentham, Mill).",
            "Act_vs_Rule":"Act: judge each act. Rule: follow rules that generally maximise utility.",
        },
        "Deontology": {
            "core":     "Some actions are inherently right or wrong regardless of consequences.",
            "Kant":     "Categorical Imperative: act only on maxims you could universalise.",
            "Rights":   "Individuals have rights that cannot be violated even for good outcomes.",
        },
        "Virtue_Ethics": {
            "core":     "Focus on character rather than rules or outcomes.",
            "Aristotle":"Eudaimonia (flourishing). Virtues: courage, justice, wisdom, temperance.",
            "Golden_Mean":"Virtue lies between extremes (e.g. courage between cowardice and recklessness).",
        },
        "Contractarianism": {
            "Hobbes":   "Social contract: give up freedoms for security of sovereign.",
            "Locke":    "Natural rights. Government by consent. Right to revolt.",
            "Rousseau": "General will. Natural goodness corrupted by society.",
            "Rawls":    "Veil of ignorance. Justice as fairness. Difference principle.",
        },
        "Care_Ethics":  "Emphasises relationships and context over universal rules. Gilligan, Noddings.",
        "Moral_Relativism":"Moral truths are relative to culture or individual.",
        "Moral_Realism": "Objective moral facts exist independently of opinions.",
    },
    "Key_Philosophers": {
        "Socrates":    "470–399 BCE. Socratic method. Know thyself. Virtue is knowledge.",
        "Plato":       "428–348 BCE. Theory of Forms. Republic. Philosopher-kings.",
        "Aristotle":   "384–322 BCE. Logic. Ethics (Nicomachean). Politics. Biology.",
        "Descartes":   "1596–1650. Cogito ergo sum. Mind-body dualism. Rationalism.",
        "Hume":        "1711–1776. Empiricism. Scepticism. Problem of induction. Is-ought gap.",
        "Kant":        "1724–1804. Categorical imperative. Critique of Pure Reason.",
        "Hegel":       "1770–1831. Dialectic. History as unfolding of Spirit.",
        "Marx":        "1818–1883. Historical materialism. Class struggle. Communism.",
        "Nietzsche":   "1844–1900. Will to power. Übermensch. God is dead.",
        "Wittgenstein":"1889–1951. Language games. Logical Positivism → Ordinary language.",
        "Sartre":      "1905–1980. Existence precedes essence. Radical freedom. Bad faith.",
        "Rawls":       "1921–2002. Theory of Justice. Veil of ignorance. Difference principle.",
        "Foucault":    "1926–1984. Power/knowledge. Archaeology of knowledge. Biopolitics.",
        "Singer":      "1946–. Effective altruism. Animal liberation. Global poverty.",
    },
    "Logic_Fallacies": {
        "Ad_Hominem":        "Attacking the person, not the argument.",
        "Straw_Man":         "Misrepresenting opponent's position.",
        "False_Dichotomy":   "Presenting only two options when more exist.",
        "Slippery_Slope":    "Assuming one step leads inevitably to extreme.",
        "Appeal_to_Authority":"Using authority as substitute for evidence.",
        "Circular_Reasoning":"Conclusion is used as premise.",
        "Hasty_Generalisation":"Drawing broad conclusion from few cases.",
        "Post_Hoc":          "Correlation mistaken for causation (after this, therefore because of this).",
        "Appeal_to_Nature":  "Natural = good, unnatural = bad.",
        "False_Cause":       "Incorrectly identifying cause.",
        "Bandwagon":         "Everyone believes it, so it must be true.",
        "Red_Herring":       "Irrelevant information distracts from main point.",
        "Tu_Quoque":         "You do it too — doesn't justify the action.",
        "Begging_the_Question":"Assumes what it tries to prove.",
    },
}

# ═══════════════════════════════════════════════════
#  SECTION 5 — WORLD GEOGRAPHY
# ═══════════════════════════════════════════════════

WORLD_GEOGRAPHY = {
    "Continents": {
        "Africa":       {"area_km2":30_370_000,"countries":54,"population":1_400_000_000,
                         "largest_country":"Algeria","longest_river":"Nile","highest_peak":"Kilimanjaro 5895m"},
        "Asia":         {"area_km2":44_579_000,"countries":48,"population":4_700_000_000,
                         "largest_country":"Russia (spans Europe too)","longest_river":"Yangtze","highest_peak":"Everest 8849m"},
        "Europe":       {"area_km2":10_530_000,"countries":44,"population":748_000_000,
                         "largest_country":"Russia","longest_river":"Volga","highest_peak":"Mont Blanc 4808m"},
        "North_America":{"area_km2":24_709_000,"countries":23,"population":592_000_000,
                         "largest_country":"Canada","longest_river":"Mississippi-Missouri","highest_peak":"Denali 6190m"},
        "South_America":{"area_km2":17_840_000,"countries":12,"population":434_000_000,
                         "largest_country":"Brazil","longest_river":"Amazon","highest_peak":"Aconcagua 6961m"},
        "Oceania":      {"area_km2":8_525_989,"countries":14,"population":43_000_000,
                         "largest_country":"Australia","highest_peak":"Puncak Jaya 4884m"},
        "Antarctica":   {"area_km2":14_200_000,"countries":0,"population":"~1000 (research)","note":"No permanent population"},
    },
    "Major_Rivers": {
        "Nile":        "6650 km. Africa. Longest river.",
        "Amazon":      "6400 km. South America. Largest by discharge.",
        "Yangtze":     "6300 km. China. Longest in Asia.",
        "Mississippi": "6275 km. USA.",
        "Yenisei":     "5539 km. Russia.",
        "Ganges":      "2525 km. India/Bangladesh. Sacred river.",
        "Congo":       "4700 km. Africa. Deepest river.",
        "Niger":       "4184 km. West Africa.",
        "Mekong":      "4350 km. Southeast Asia.",
        "Danube":      "2860 km. Europe. Flows through 10 countries.",
    },
    "Major_Mountain_Ranges": {
        "Himalayas":   "Asia. Contains 9 of 10 highest peaks. Formed by India-Asia collision.",
        "Andes":       "South America. Longest continental range. 7000 km.",
        "Rockies":     "North America. 4800 km.",
        "Alps":        "Europe. 1200 km.",
        "Urals":       "Russia. Boundary of Europe and Asia.",
        "Atlas":       "North Africa.",
        "Appalachians":"Eastern USA. Ancient range.",
        "Caucasus":    "Between Black and Caspian Seas.",
    },
    "Climate_Zones_Geography": {
        "Equatorial":  "Around equator. Hot and wet all year. Amazon, Congo, SE Asia.",
        "Tropical_Monsoon":"Wet season and dry season. India, West Africa.",
        "Desert":      "< 250mm rain. Sahara, Arabian, Atacama, Gobi.",
        "Mediterranean":"Hot dry summer, mild wet winter. Mediterranean coast, California.",
        "Temperate_Maritime":"Mild, cloudy, rain year round. NW Europe.",
        "Continental": "Cold winters, warm summers. Central Europe, central North America.",
        "Subarctic":   "Very cold winters. Siberia, Canada.",
        "Polar":       "Ice and tundra. Antarctica, Arctic.",
    },
    "Oceans_Facts": {
        "Pacific":  "Largest. 165M km². Deepest (Mariana Trench 11,034m).",
        "Atlantic": "Second. 106M km². Widening by ~2.5cm/year.",
        "Indian":   "Third. 70M km². Warmest.",
        "Southern": "Around Antarctica. Recognised as 5th ocean in 2000.",
        "Arctic":   "Smallest. Largely frozen. Rapidly changing.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 6 — ECONOMICS FUNDAMENTALS
# ═══════════════════════════════════════════════════

ECONOMICS = {
    "Microeconomics": {
        "Supply_and_Demand": {
            "Law_of_Demand":  "Price rises → quantity demanded falls (ceteris paribus).",
            "Law_of_Supply":  "Price rises → quantity supplied rises.",
            "Equilibrium":    "Price where quantity supplied = quantity demanded.",
            "Elasticity":     "How sensitive quantity is to price change.",
            "Elastic":        "|PED| > 1. Luxury goods. Small price change → big demand change.",
            "Inelastic":      "|PED| < 1. Necessities. Price change → small demand change.",
            "Consumer_Surplus":"Benefit consumers get above what they pay.",
            "Producer_Surplus":"Benefit producers get above minimum they'd accept.",
        },
        "Market_Structures": {
            "Perfect_Competition":"Many firms, identical products, price takers. Theoretical.",
            "Monopoly":           "Single seller. Price maker. Deadweight loss.",
            "Oligopoly":          "Few firms. Interdependence. Game theory applies.",
            "Monopolistic_Comp":  "Many firms, differentiated products. Some pricing power.",
        },
        "Externalities": {
            "Negative":  "Costs imposed on third parties (pollution). Market overproduces.",
            "Positive":  "Benefits to third parties (education). Market underproduces.",
            "Pigouvian_Tax":"Tax equal to external cost — internalises externality.",
            "Coase_Theorem":"If property rights clear and transaction costs low, parties negotiate efficient outcome.",
        },
    },
    "Macroeconomics": {
        "GDP": {
            "definition":    "Gross Domestic Product. Total value of goods/services produced.",
            "components":    "GDP = C + I + G + (X-M). Consumption + Investment + Government + Net Exports.",
            "Nominal_vs_Real":"Nominal uses current prices. Real adjusts for inflation.",
            "GDP_per_capita":"GDP / population. Rough measure of living standard.",
            "Limitations":   "Ignores inequality, unpaid work, sustainability, wellbeing.",
        },
        "Inflation": {
            "definition":   "General rise in price level. Reduces purchasing power.",
            "CPI":          "Consumer Price Index. Basket of goods and services.",
            "Causes":       {"Demand_Pull":"Excess demand (too much money chasing goods).",
                             "Cost_Push":"Rising production costs (oil price shock).",
                             "Built_In":"Wage-price spiral."},
            "Hyperinflation":"Inflation > 50%/month. Zimbabwe 2008, Weimar Germany 1923.",
            "Deflation":    "Falling prices. Can cause depression (delay purchases).",
            "Target":       "Most central banks target ~2% inflation.",
        },
        "Unemployment": {
            "Types":        {"Frictional":"Between jobs. Natural and healthy.",
                             "Structural":"Skills mismatch. Technology or trade.",
                             "Cyclical":  "Recession. Lack of aggregate demand.",
                             "Seasonal":  "Predictable seasonal patterns."},
            "Natural_Rate": "Unemployment rate when economy at full capacity (~4-5%).",
            "Phillips_Curve":"Inverse relationship between inflation and unemployment (short run).",
        },
        "Monetary_Policy": {
            "Central_Banks": "Federal Reserve (USA), ECB (EU), Bank of England, Bank of Japan.",
            "Tools":         {"Interest_Rates":"Lower rates → cheaper borrowing → more spending.",
                              "QE":            "Buy government bonds → increase money supply.",
                              "Reserve_Requirements":"Minimum banks must hold (less used now)."},
            "Objectives":    "Price stability (low inflation), maximum employment, financial stability.",
        },
        "Fiscal_Policy": {
            "Expansionary":  "Increase government spending or cut taxes — stimulate economy.",
            "Contractionary":"Cut spending or raise taxes — cool overheating economy.",
            "Multiplier":    "Each £ of government spending creates more than £1 of output.",
            "Crowding_Out":  "Government borrowing raises interest rates — reduces private investment.",
        },
    },
    "Development_Economics": {
        "Measures":          {"HDI":"Human Development Index. Life expectancy + education + income.",
                              "Gini":"Inequality. 0=perfect equality, 1=total inequality.",
                              "PPP":"Purchasing Power Parity. Adjusts for cost of living."},
        "Theories":          {"Modernisation":"Developing countries follow path of developed ones.",
                              "Dependency":   "Underdevelopment caused by exploitation by rich countries.",
                              "Capability":   "Amartya Sen. Focus on human capabilities and freedoms."},
        "Aid_vs_Trade":      "Controversial — aid can create dependency; trade builds capacity.",
        "Sustainable_Dev":   "Meeting present needs without compromising future generations (Brundtland 1987).",
        "SDGs":              "17 UN Sustainable Development Goals. Adopted 2015. Deadline 2030.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 7 — MAJOR RELIGIONS
# ═══════════════════════════════════════════════════

WORLD_RELIGIONS = {
    "Christianity": {
        "followers":   "~2.4 billion (largest)",
        "founded":     "1st century CE, Middle East",
        "core_beliefs":["One God","Jesus Christ as Son of God and saviour","Bible as scripture",
                        "Afterlife (heaven/hell)","Resurrection","Trinity (Father, Son, Holy Spirit)"],
        "branches":    {"Catholic":"~1.3B. Pope as head.","Protestant":"~900M. Luther's Reformation 1517.",
                        "Orthodox":"~260M. Eastern. Split 1054 CE."},
    },
    "Islam": {
        "followers":   "~1.9 billion (second largest)",
        "founded":     "7th century CE, Arabia. Prophet Muhammad.",
        "core_beliefs":["One God (Allah)","Muhammad as final prophet","Quran as word of God",
                        "Five Pillars: Shahada, Salat, Zakat, Sawm, Hajj","Afterlife"],
        "branches":    {"Sunni":"~85-90%. Follow tradition of Prophet.","Shia":"~10-15%. Ali's succession."},
    },
    "Hinduism": {
        "followers":   "~1.2 billion",
        "founded":     "c.1500 BCE or older. Indus Valley roots.",
        "core_beliefs":["Brahman (universal soul)","Atman (individual soul)","Dharma (duty/righteousness)",
                        "Karma (action and consequence)","Samsara (cycle of rebirth)","Moksha (liberation)"],
        "texts":       ["Vedas","Upanishads","Bhagavad Gita","Ramayana","Mahabharata"],
    },
    "Buddhism": {
        "followers":   "~500 million",
        "founded":     "c.500 BCE. Siddhartha Gautama (Buddha).",
        "core_beliefs":["Four Noble Truths (suffering, its cause, cessation, path)",
                        "Eightfold Path","No permanent self","Karma and rebirth","Nirvana (liberation)"],
        "branches":    {"Theravada":"Older tradition. SE Asia.","Mahayana":"Bodhisattva ideal. East Asia.",
                        "Vajrayana":"Tibetan tradition."},
    },
    "Judaism": {
        "followers":   "~15 million",
        "founded":     "c.2000 BCE. Abraham.",
        "core_beliefs":["One God (monotheism — one of first)","Torah as God's word",
                        "Covenant between God and Jewish people","Talmudic law","Messiah yet to come"],
        "branches":    ["Orthodox","Conservative","Reform","Reconstructionist"],
    },
    "Sikhism": {
        "followers":   "~30 million",
        "founded":     "15th century CE. Punjab. Guru Nanak.",
        "core_beliefs":["One God","Equality of all humans","Service (seva)","Meditation on God's name",
                        "Reincarnation and karma","Five Ks (Panj Kakars)"],
    },
}

# ═══════════════════════════════════════════════════
#  MAIN RUN FUNCTION
# ═══════════════════════════════════════════════════

def run(query: str) -> str:
    import json
    q = query.lower()

    if "ancient" in q or "civilisation" in q or "civilization" in q:
        for key in ANCIENT_CIVILISATIONS:
            if key.lower().replace("_"," ") in q:
                return json.dumps(ANCIENT_CIVILISATIONS[key], indent=2)
        return "Ancient civilisations: " + ", ".join(ANCIENT_CIVILISATIONS.keys())

    if "timeline" in q or "history" in q and "major" in q:
        return "\n".join(f"  {k}: {v[:80]}" for k,v in WORLD_HISTORY_TIMELINE["Key_Turning_Points"].items())

    if "political system" in q or "democracy" in q or "government" in q:
        if "economic" in q:
            return json.dumps(POLITICAL_SYSTEMS["Economic_Systems"], indent=2)
        return json.dumps(POLITICAL_SYSTEMS["Democracy"], indent=2)

    if "philosophy" in q or "philosopher" in q or "ethics" in q:
        if "fallac" in q:
            return json.dumps(PHILOSOPHY["Logic_Fallacies"], indent=2)
        if "ethic" in q or "moral" in q:
            return json.dumps({k:v["core"] if isinstance(v,dict) and "core" in v else v
                               for k,v in PHILOSOPHY["Major_Ethical_Theories"].items()}, indent=2)
        return "Philosophers: " + ", ".join(PHILOSOPHY["Key_Philosophers"].keys())

    if "philosopher" in q:
        for name, desc in PHILOSOPHY["Key_Philosophers"].items():
            if name.lower() in q:
                return f"{name}: {desc}"

    if "fallac" in q:
        return json.dumps(PHILOSOPHY["Logic_Fallacies"], indent=2)

    if "geography" in q or "continent" in q or "country" in q:
        if "river" in q:
            return json.dumps(WORLD_GEOGRAPHY["Major_Rivers"], indent=2)
        if "mountain" in q:
            return json.dumps(WORLD_GEOGRAPHY["Major_Mountain_Ranges"], indent=2)
        if "ocean" in q:
            return json.dumps(WORLD_GEOGRAPHY["Oceans_Facts"], indent=2)
        return json.dumps({k:{"area_km2":v["area_km2"],"countries":v["countries"],
                              "population":v["population"]}
                           for k,v in WORLD_GEOGRAPHY["Continents"].items()}, indent=2)

    if "economics" in q or "supply" in q or "demand" in q or "gdp" in q or "inflation" in q:
        if "gdp" in q:
            return json.dumps(ECONOMICS["Macroeconomics"]["GDP"], indent=2)
        if "inflation" in q:
            return json.dumps(ECONOMICS["Macroeconomics"]["Inflation"], indent=2)
        if "unemployment" in q:
            return json.dumps(ECONOMICS["Macroeconomics"]["Unemployment"], indent=2)
        if "market" in q:
            return json.dumps(ECONOMICS["Microeconomics"]["Market_Structures"], indent=2)
        return json.dumps(ECONOMICS["Microeconomics"]["Supply_and_Demand"], indent=2)

    if "religion" in q or "christianity" in q or "islam" in q or "buddhism" in q or "hinduism" in q:
        for rel in WORLD_RELIGIONS:
            if rel.lower() in q:
                return json.dumps(WORLD_RELIGIONS[rel], indent=2)
        return json.dumps({k:v["followers"] for k,v in WORLD_RELIGIONS.items()}, indent=2)

    if "roman" in q or "greece" in q or "greek" in q or "egypt" in q:
        for civ in ANCIENT_CIVILISATIONS:
            if civ.lower().split("_")[0] in q or civ.lower() in q:
                return json.dumps(ANCIENT_CIVILISATIONS[civ], indent=2)

    return ("History & World knowledge ready. Try:\n"
            "  • 'ancient Rome civilisation'\n"
            "  • 'major history timeline'\n"
            "  • 'democracy political systems'\n"
            "  • 'Kant philosophy'\n"
            "  • 'logic fallacies'\n"
            "  • 'ethical theories'\n"
            "  • 'world continents geography'\n"
            "  • 'major rivers'\n"
            "  • 'GDP economics'\n"
            "  • 'inflation macroeconomics'\n"
            "  • 'market structures'\n"
            "  • 'Buddhism religion'")

if __name__ == "__main__":
    import json
    print("Civilisations:", list(ANCIENT_CIVILISATIONS.keys()))
    print("Timeline events:", len(WORLD_HISTORY_TIMELINE["Key_Turning_Points"]))
    print("Philosophers:", len(PHILOSOPHY["Key_Philosophers"]))
    print("Logic fallacies:", len(PHILOSOPHY["Logic_Fallacies"]))
    print("\nNewton's 1st Law equivalent (Aristotle on motion):")
    print(PHILOSOPHY["Key_Philosophers"]["Aristotle"])
