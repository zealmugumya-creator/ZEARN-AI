"""
skill_science_knowledge.py
──────────────────────────
Deep science knowledge for your AI.
Covers: Physics, Chemistry, Biology, Astronomy,
        Earth Sciences, Scientific Method, Units & Constants.
No external dependencies.
"""

import math

# ═══════════════════════════════════════════════════
#  SECTION 1 — PHYSICAL CONSTANTS
# ═══════════════════════════════════════════════════

PHYSICAL_CONSTANTS = {
    "Speed_of_light_c":        {"value": 299_792_458,       "unit": "m/s",       "symbol": "c"},
    "Planck_constant_h":       {"value": 6.626e-34,          "unit": "J·s",       "symbol": "h"},
    "Reduced_Planck_hbar":     {"value": 1.055e-34,          "unit": "J·s",       "symbol": "ħ"},
    "Gravitational_G":         {"value": 6.674e-11,          "unit": "N·m²/kg²",  "symbol": "G"},
    "Boltzmann_k":             {"value": 1.381e-23,          "unit": "J/K",       "symbol": "k_B"},
    "Avogadro_N":              {"value": 6.022e23,           "unit": "mol⁻¹",     "symbol": "N_A"},
    "Elementary_charge_e":     {"value": 1.602e-19,          "unit": "C",         "symbol": "e"},
    "Electron_mass":           {"value": 9.109e-31,          "unit": "kg",        "symbol": "m_e"},
    "Proton_mass":             {"value": 1.673e-27,          "unit": "kg",        "symbol": "m_p"},
    "Neutron_mass":            {"value": 1.675e-27,          "unit": "kg",        "symbol": "m_n"},
    "Permittivity_vacuum":     {"value": 8.854e-12,          "unit": "F/m",       "symbol": "ε₀"},
    "Permeability_vacuum":     {"value": 1.257e-6,           "unit": "N/A²",      "symbol": "μ₀"},
    "Gas_constant_R":          {"value": 8.314,              "unit": "J/(mol·K)", "symbol": "R"},
    "Stefan_Boltzmann":        {"value": 5.671e-8,           "unit": "W/(m²·K⁴)","symbol": "σ"},
    "Faraday_constant":        {"value": 96485,              "unit": "C/mol",     "symbol": "F"},
    "Bohr_radius":             {"value": 5.292e-11,          "unit": "m",         "symbol": "a₀"},
    "Fine_structure_alpha":    {"value": 7.297e-3,           "unit": "dimensionless","symbol":"α"},
}

# ═══════════════════════════════════════════════════
#  SECTION 2 — PHYSICS
# ═══════════════════════════════════════════════════

PHYSICS = {
    "Classical_Mechanics": {
        "Newtons_Laws": {
            "First":   "An object stays at rest or uniform motion unless acted on by a net force.",
            "Second":  "F = ma. Net force equals mass times acceleration.",
            "Third":   "Every action has an equal and opposite reaction.",
        },
        "Kinematics": {
            "v = u + at":         "Final velocity = initial + acceleration × time.",
            "s = ut + ½at²":      "Displacement with constant acceleration.",
            "v² = u² + 2as":      "Velocity-displacement relation.",
            "s = (u+v)/2 × t":    "Average velocity × time.",
        },
        "Energy_and_Work": {
            "KE = ½mv²":          "Kinetic energy.",
            "PE = mgh":           "Gravitational potential energy.",
            "W = F·d·cosθ":       "Work done by force.",
            "Power = W/t":        "Rate of doing work.",
            "Conservation":       "Total energy in closed system is constant.",
        },
        "Rotational": {
            "τ = r × F":          "Torque = radius × force.",
            "L = Iω":             "Angular momentum = moment of inertia × angular velocity.",
            "I = Σmr²":           "Moment of inertia.",
            "α = τ/I":            "Angular acceleration = torque / moment of inertia.",
        },
        "Gravity": {
            "F = Gm₁m₂/r²":      "Gravitational force between two masses.",
            "g = GM/r²":          "Gravitational field strength.",
            "Escape_velocity":    "v = √(2GM/r). Speed to escape gravity.",
            "Orbital_velocity":   "v = √(GM/r). Speed for circular orbit.",
            "Keplers_Third":      "T² ∝ r³. Period squared ∝ semi-major axis cubed.",
        }
    },
    "Thermodynamics": {
        "Laws": {
            "Zeroth": "If A=B and B=C in thermal equilibrium, then A=C.",
            "First":  "ΔU = Q - W. Energy change = heat added - work done.",
            "Second": "Entropy of isolated system never decreases. ΔS ≥ 0.",
            "Third":  "Entropy approaches constant as temperature → absolute zero.",
        },
        "Key_Concepts": {
            "Entropy":        "Measure of disorder/randomness. S = k_B × ln(Ω).",
            "Enthalpy":       "H = U + PV. Heat content at constant pressure.",
            "Gibbs_Energy":   "G = H - TS. Spontaneity: ΔG < 0 is spontaneous.",
            "Carnot_Efficiency":"η = 1 - T_cold/T_hot. Maximum possible efficiency.",
            "Heat_Capacity":  "Q = mcΔT. Heat absorbed for temperature change.",
            "Ideal_Gas":      "PV = nRT. Pressure × volume = moles × R × temperature.",
            "Boltzmann_Distribution":"Probability of energy state ∝ e^(-E/kT).",
        }
    },
    "Electromagnetism": {
        "Coulombs_Law":       "F = kq₁q₂/r². Force between charges.",
        "Electric_Field":     "E = F/q = kQ/r². Force per unit charge.",
        "Gauss_Law":          "∮E·dA = Q_enc/ε₀. Total flux = enclosed charge.",
        "Faradays_Law":       "EMF = -dΦ/dt. Changing magnetic flux induces EMF.",
        "Ohms_Law":           "V = IR. Voltage = current × resistance.",
        "Power":              "P = IV = I²R = V²/R.",
        "Maxwells_Equations": ["∇·E = ρ/ε₀","∇·B = 0","∇×E = -∂B/∂t","∇×B = μ₀J + μ₀ε₀∂E/∂t"],
        "EM_Wave_Speed":      "c = 1/√(μ₀ε₀) = 3×10⁸ m/s.",
        "Electromagnetic_Spectrum": {
            "Radio":       ">1m",
            "Microwave":   "1mm–1m",
            "Infrared":    "700nm–1mm",
            "Visible":     "400–700nm",
            "Ultraviolet": "10–400nm",
            "X-ray":       "0.01–10nm",
            "Gamma":       "<0.01nm",
        }
    },
    "Quantum_Mechanics": {
        "Key_Principles": {
            "Wave_Particle_Duality":"Light and matter exhibit both wave and particle properties.",
            "Uncertainty":         "ΔxΔp ≥ ħ/2. Cannot know position and momentum precisely.",
            "Superposition":       "Quantum state can be combination of multiple states.",
            "Entanglement":        "Two particles correlated regardless of distance.",
            "Wave_Function":       "ψ(x,t) — probability amplitude. |ψ|² = probability density.",
            "Schrodinger_Eq":      "iħ ∂ψ/∂t = Ĥψ. Governs quantum state evolution.",
            "Quantisation":        "Energy comes in discrete packets (quanta): E = hf.",
        },
        "Quantum_Numbers": {
            "n":  "Principal — energy level (1,2,3...).",
            "l":  "Angular momentum — orbital shape (0 to n-1).",
            "m_l":"Magnetic — orbital orientation (-l to +l).",
            "m_s":"Spin — +½ or -½.",
        },
        "Atomic_Orbitals": {
            "s": "Spherical. l=0. 2 electrons max.",
            "p": "Dumbbell. l=1. 6 electrons max (3 orbitals).",
            "d": "Complex. l=2. 10 electrons max (5 orbitals).",
            "f": "Very complex. l=3. 14 electrons max (7 orbitals).",
        }
    },
    "Relativity": {
        "Special": {
            "Postulates":       ["Speed of light same for all observers.","Laws of physics same in all inertial frames."],
            "Time_Dilation":    "t = t₀/√(1-v²/c²). Moving clocks run slow.",
            "Length_Contraction":"L = L₀√(1-v²/c²). Moving objects shorten.",
            "Mass_Energy":      "E = mc². Mass and energy are equivalent.",
            "Relativistic_KE":  "KE = (γ-1)mc². γ = 1/√(1-v²/c²).",
        },
        "General": {
            "Core_Idea":        "Gravity is curvature of spacetime caused by mass-energy.",
            "Equivalence":      "Gravitational and inertial mass are the same.",
            "Gravitational_Time":"Clocks run slower in stronger gravitational fields.",
            "Black_Holes":      "Region where escape velocity > c. Event horizon boundary.",
            "Gravitational_Waves":"Ripples in spacetime. Detected by LIGO 2015.",
        }
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 3 — CHEMISTRY
# ═══════════════════════════════════════════════════

CHEMISTRY = {
    "Periodic_Table_Groups": {
        "Group_1_Alkali":     "Li,Na,K,Rb,Cs,Fr. 1 valence electron. Highly reactive. Form +1 ions.",
        "Group_2_Alkaline":   "Be,Mg,Ca,Sr,Ba,Ra. 2 valence electrons. Form +2 ions.",
        "Group_17_Halogens":  "F,Cl,Br,I,At. 7 valence electrons. Very reactive. Form -1 ions.",
        "Group_18_Noble":     "He,Ne,Ar,Kr,Xe,Rn. Full shells. Largely inert.",
        "Transition_Metals":  "Groups 3-12. Variable oxidation states. Coloured compounds. Catalysts.",
        "Lanthanides":        "f-block. Elements 57-71. Similar chemistry.",
        "Actinides":          "f-block. Elements 89-103. Mostly radioactive.",
    },
    "Chemical_Bonding": {
        "Ionic":        "Transfer of electrons. Metal + nonmetal. High melting point. Conducts in solution.",
        "Covalent":     "Sharing electrons. Nonmetal + nonmetal. Directional bonds.",
        "Metallic":     "Delocalised electrons. Good conductors. Malleable.",
        "Hydrogen":     "X-H···Y. Strong dipole. Explains water's high boiling point.",
        "Van_der_Waals":"Weak intermolecular. London dispersion + dipole-dipole.",
        "VSEPR":        "Valence Shell Electron Pair Repulsion — predicts molecular geometry.",
        "Bond_Strength": {"Triple":"Shortest, strongest.","Double":"Medium.","Single":"Longest, weakest."},
    },
    "Thermochemistry": {
        "Hess_Law":          "ΔH is path-independent — depends only on initial and final states.",
        "Formation_Enthalpy":"ΔHf° — enthalpy to form 1 mol from elements in standard states.",
        "Bond_Enthalpy":     "Energy to break 1 mol of bonds in gaseous state.",
        "Hesss_Calculation": "ΔH_rxn = ΣΔHf(products) - ΣΔHf(reactants).",
        "Spontaneity":       "ΔG = ΔH - TΔS. Spontaneous if ΔG < 0.",
    },
    "Chemical_Equilibrium": {
        "Kc":            "Equilibrium constant in terms of concentration.",
        "Kp":            "Equilibrium constant in terms of partial pressure.",
        "Le_Chatelier":  "Stress on equilibrium shifts it to oppose the stress.",
        "ICE_Table":     "Initial, Change, Equilibrium — solve for concentrations.",
        "Acid_Base": {
            "pH":        "pH = -log[H⁺]. 0=strong acid, 7=neutral, 14=strong base.",
            "Ka":        "Acid dissociation constant. Higher Ka = stronger acid.",
            "Buffer":    "Resists pH change. Weak acid + conjugate base.",
            "Henderson": "pH = pKa + log([A⁻]/[HA]). Henderson-Hasselbalch equation.",
            "Bronsted":  "Acid = proton donor. Base = proton acceptor.",
            "Lewis":     "Acid = electron pair acceptor. Base = electron pair donor.",
        }
    },
    "Organic_Chemistry": {
        "Functional_Groups": {
            "Alkane":    "C-C single bonds. CₙH₂ₙ₊₂. Least reactive.",
            "Alkene":    "C=C double bond. CₙH₂ₙ. Addition reactions.",
            "Alkyne":    "C≡C triple bond. CₙH₂ₙ₋₂.",
            "Alcohol":   "-OH. Oxidised to aldehyde/ketone/acid.",
            "Aldehyde":  "-CHO. Oxidised to carboxylic acid.",
            "Ketone":    "C=O (not terminal). Cannot be oxidised easily.",
            "Carboxylic":"COOH. Weak acid. Forms esters with alcohols.",
            "Ester":     "COO. Formed by condensation. Fragrant compounds.",
            "Amine":     "-NH₂. Basic. DNA bases, amino acids.",
            "Amide":     "CONH. Peptide bonds. Nylon.",
            "Benzene":   "Aromatic ring. Extra stability from delocalisation.",
        },
        "Reaction_Types": {
            "Addition":      "Atoms add across double/triple bond.",
            "Substitution":  "One atom/group replaces another.",
            "Elimination":   "Atoms removed to form double bond.",
            "Condensation":  "Two molecules join, small molecule lost (H₂O).",
            "Hydrolysis":    "Bond broken using water.",
            "Polymerisation":"Monomers join to form polymer.",
            "Oxidation":     "Lose hydrogen or gain oxygen.",
            "Reduction":     "Gain hydrogen or lose oxygen.",
        },
        "Isomerism": {
            "Structural":    "Same formula, different connectivity.",
            "Geometric":     "cis/trans around double bond.",
            "Optical":       "Non-superimposable mirror images (chiral centre).",
            "Conformational":"Rotation around single bonds (eclipsed/staggered).",
        }
    },
    "Biochemistry_Basics": {
        "Carbohydrates":  "Glucose C₆H₁₂O₆. Energy source. Glycogen storage. Cellulose structure.",
        "Proteins":       "Amino acids linked by peptide bonds. Structure: primary→secondary→tertiary→quaternary.",
        "Lipids":         "Fats, oils, phospholipids. Cell membranes. Energy storage. Hormones.",
        "Nucleic_Acids":  "DNA (deoxyribose, ATCG) and RNA (ribose, AUCG). Genetic information.",
        "Enzymes":        "Protein catalysts. Active site. Substrate specificity. pH and temperature sensitive.",
        "ATP":            "Adenosine triphosphate. Universal energy currency. ADP + Pᵢ + energy ↔ ATP.",
        "Cellular_Respiration":"Glucose + O₂ → CO₂ + H₂O + 36-38 ATP. Glycolysis→Krebs→ETC.",
        "Photosynthesis": "6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂. Light reactions + Calvin cycle.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 4 — BIOLOGY
# ═══════════════════════════════════════════════════

BIOLOGY = {
    "Cell_Biology": {
        "Cell_Types": {
            "Prokaryotic":"No membrane-bound nucleus. Bacteria, Archaea. Circular DNA.",
            "Eukaryotic": "Membrane-bound nucleus. Animals, plants, fungi, protists.",
        },
        "Organelles": {
            "Nucleus":        "Contains DNA. Controls cell activities.",
            "Mitochondria":   "ATP production via cellular respiration. Has own DNA.",
            "Ribosomes":      "Protein synthesis. Found free or on rough ER.",
            "ER_Rough":       "Protein synthesis and processing. Studded with ribosomes.",
            "ER_Smooth":      "Lipid synthesis, detoxification.",
            "Golgi_Apparatus":"Modifies, sorts, packages proteins for secretion.",
            "Lysosomes":      "Digestive enzymes. Autophagy.",
            "Vacuole":        "Storage. Large in plant cells (turgor pressure).",
            "Chloroplasts":   "Photosynthesis. Only in plant/algae cells. Has own DNA.",
            "Cell_Wall":      "Cellulose (plants), chitin (fungi), peptidoglycan (bacteria).",
            "Cytoskeleton":   "Microfilaments, microtubules, intermediate filaments. Shape and movement.",
            "Centrioles":     "Cell division. Form spindle fibres. Animal cells only.",
        },
        "Cell_Division": {
            "Mitosis":  "PMAT — Prophase, Metaphase, Anaphase, Telophase. 2 identical daughter cells.",
            "Meiosis":  "Two rounds. 4 genetically diverse haploid cells. Gametes.",
            "Interphase":"G1 (growth) → S (DNA replication) → G2 (growth) → M (division).",
        }
    },
    "Genetics": {
        "DNA_Structure":    "Double helix. Deoxyribose-phosphate backbone. Base pairs: A-T, G-C.",
        "Central_Dogma":    "DNA → (Transcription) → mRNA → (Translation) → Protein.",
        "Genetic_Code":     "64 codons, 20 amino acids, 3 stop codons. Redundant (degenerate).",
        "Mutations": {
            "Point":        "Single nucleotide change. Missense, nonsense, silent.",
            "Frameshift":   "Insertion or deletion — shifts reading frame.",
            "Chromosomal":  "Large-scale — deletion, duplication, inversion, translocation.",
        },
        "Mendelian_Genetics": {
            "Dominant_Recessive":"Dominant allele expressed over recessive.",
            "Law_of_Segregation":"Two alleles separate during gamete formation.",
            "Law_of_Assortment": "Genes on different chromosomes assort independently.",
            "Incomplete_Dominance":"Neither allele completely dominant — blend.",
            "Codominance":       "Both alleles fully expressed (e.g. AB blood type).",
            "Sex_Linkage":       "Genes on X chromosome. Males (XY) show X-linked traits more.",
        },
        "Modern_Genetics": {
            "PCR":          "Polymerase Chain Reaction — amplify DNA segments.",
            "CRISPR":       "Gene editing — Cas9 nuclease guided by RNA to target sequence.",
            "Gel_Electrophoresis":"Separate DNA fragments by size. Fingerprinting.",
            "Sequencing":   "Determine nucleotide sequence. Next-gen: Illumina, Oxford Nanopore.",
            "Epigenetics":  "Gene expression without DNA sequence change. Methylation, histones.",
        }
    },
    "Evolution": {
        "Natural_Selection":"Variation + inheritance + differential reproduction = adaptation.",
        "Hardy_Weinberg":   "p² + 2pq + q² = 1. Allele frequencies stable without selection.",
        "Speciation": {
            "Allopatric":   "Geographic isolation leads to separate evolution.",
            "Sympatric":    "Speciation without geographic isolation.",
            "Adaptive_Radiation":"Single ancestor → many species filling niches.",
        },
        "Evidence": ["Fossil record","Comparative anatomy","Molecular homology","Biogeography","Direct observation"],
        "Mechanisms":["Natural selection","Genetic drift","Mutation","Gene flow","Sexual selection"],
    },
    "Ecology": {
        "Levels":       ["Individual","Population","Community","Ecosystem","Biome","Biosphere"],
        "Energy_Flow":  "10% rule — only ~10% energy transfers between trophic levels.",
        "Nutrient_Cycles":["Carbon cycle","Nitrogen cycle","Phosphorus cycle","Water cycle"],
        "Biomes": {
            "Tropical_Rainforest":"High rainfall, biodiversity. Amazon, Congo, SE Asia.",
            "Deciduous_Forest":  "Temperate, seasonal. Europe, E. North America.",
            "Grassland":         "Low rainfall, grasses dominate. Savanna, prairie, steppe.",
            "Desert":            "<250mm rain/year. Hot or cold. 1/3 of Earth's surface.",
            "Tundra":            "Arctic/alpine. Permafrost. Low biodiversity.",
            "Taiga_Boreal":      "Coniferous forest. Largest biome.",
            "Coral_Reef":        "Marine. Highest ocean biodiversity.",
            "Ocean":             "Covers 71% of Earth. Zones: epipelagic→hadal.",
        },
        "Population_Dynamics": {
            "Exponential_Growth":"Unlimited resources. dN/dt = rN.",
            "Logistic_Growth":   "Carrying capacity K. dN/dt = rN(1-N/K).",
            "Predator_Prey":     "Lotka-Volterra equations. Oscillating populations.",
            "Keystone_Species":  "Disproportionate impact on ecosystem.",
        }
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 5 — ASTRONOMY & COSMOLOGY
# ═══════════════════════════════════════════════════

ASTRONOMY = {
    "Solar_System": {
        "Sun":      "G-type main-sequence star. 99.86% of solar system mass. Surface 5500°C.",
        "Planets":  {
            "Mercury":"0.39 AU. No atmosphere. Extreme temps (-180 to 430°C).",
            "Venus":  "0.72 AU. Hottest planet (465°C). CO₂ atmosphere. Retrograde rotation.",
            "Earth":  "1 AU. Only known life. 71% water. 1 moon.",
            "Mars":   "1.52 AU. Thin CO₂ atmosphere. Olympus Mons (largest volcano). 2 moons.",
            "Jupiter":"5.2 AU. Largest. Great Red Spot. 95 moons. Mostly H and He.",
            "Saturn": "9.5 AU. Rings (ice and rock). Lowest density. 146 moons.",
            "Uranus": "19.2 AU. Rotates on side. Ice giant. 27 moons.",
            "Neptune":"30.1 AU. Strongest winds (2100 km/h). 16 moons. Triton retrograde.",
        },
        "Other_Objects": {
            "Asteroid_Belt":"Between Mars and Jupiter. Mostly rock and metal.",
            "Kuiper_Belt":  "Beyond Neptune. Icy bodies. Pluto is here.",
            "Oort_Cloud":   "Distant shell of icy objects. Source of long-period comets.",
            "Comets":       "Ice and dust. Tail points away from Sun (solar wind).",
        }
    },
    "Stellar_Evolution": {
        "Star_Formation":   "Nebula collapses under gravity. Protostar → main sequence when fusion begins.",
        "Main_Sequence":    "Stable hydrogen fusion. Duration depends on mass. Sun: ~10 billion years.",
        "Low_Mass_End":     "Red giant → planetary nebula → white dwarf → black dwarf.",
        "High_Mass_End":    "Red supergiant → supernova → neutron star or black hole.",
        "HR_Diagram":       "Hertzsprung-Russell diagram. Temperature vs luminosity. Star classification.",
        "Star_Classes":     "OBAFGKM (Oh Be A Fine Girl/Guy Kiss Me). O=hottest, M=coolest.",
        "Spectral_Lines":   "Each element absorbs/emits specific wavelengths — stellar composition.",
        "Cepheid_Variables":"Pulsating stars. Period-luminosity relation → measure distances.",
    },
    "Cosmology": {
        "Big_Bang":         "Universe began ~13.8 billion years ago. Expanding from hot dense state.",
        "Cosmic_Inflation": "Rapid expansion 10⁻³⁶ to 10⁻³² seconds. Explains flatness and horizon.",
        "CMB":              "Cosmic Microwave Background — afterglow of Big Bang. T = 2.725 K.",
        "Dark_Matter":      "27% of universe. Doesn't emit light. Inferred from gravity. Unknown nature.",
        "Dark_Energy":      "68% of universe. Causes accelerating expansion. Unknown nature.",
        "Ordinary_Matter":  "5% of universe (stars, gas, planets, us).",
        "Hubble_Law":       "v = H₀d. Galaxies recede at speed proportional to distance.",
        "Hubble_Constant":  "H₀ ≈ 70 km/s/Mpc. Controversy about exact value.",
        "Fate_of_Universe": {"Big_Freeze":"Heat death — maximum entropy.",
                              "Big_Rip":  "Dark energy tears apart matter.",
                              "Big_Crunch":"Gravity reverses expansion."},
    },
    "Useful_Distances": {
        "Moon":             "384,400 km average. 1.3 light-seconds.",
        "Sun":              "149.6 million km (1 AU). 8.3 light-minutes.",
        "Nearest_star":     "Proxima Centauri. 4.24 light-years.",
        "Milky_Way":        "~100,000 light-years diameter. ~250 billion stars.",
        "Andromeda":        "2.537 million light-years. Will merge with Milky Way in ~4.5 billion years.",
        "Observable_Universe":"~93 billion light-years diameter.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 6 — EARTH SCIENCES
# ═══════════════════════════════════════════════════

EARTH_SCIENCES = {
    "Geology": {
        "Earths_Layers":    {"Crust":"0-70km","Mantle":"70-2890km","Outer_Core":"2890-5150km (liquid)","Inner_Core":"5150-6371km (solid iron)"},
        "Rock_Cycle":       "Igneous → weathering → sediment → sedimentary → pressure → metamorphic → melting → igneous.",
        "Rock_Types": {
            "Igneous":      "From magma. Intrusive (granite) or extrusive (basalt/obsidian).",
            "Sedimentary":  "Compressed sediment. Limestone, sandstone, shale. Contains fossils.",
            "Metamorphic":  "Transformed by heat/pressure. Marble from limestone, slate from shale.",
        },
        "Plate_Tectonics": {
            "Convergent":   "Plates collide. Subduction zones, mountain building.",
            "Divergent":    "Plates separate. Mid-ocean ridges, rift valleys.",
            "Transform":    "Plates slide past. Earthquakes (San Andreas Fault).",
            "Evidence":     ["Seafloor spreading","Fossil distribution","Fit of continents","Magnetic striping"],
        },
        "Earthquakes": {
            "Richter_Scale":"Logarithmic. Each unit = 10× amplitude, ~31.6× energy.",
            "Moment_Magnitude":"More accurate for large quakes. Modern standard.",
            "P_Waves":      "Primary. Compressional. Travel through solids and liquids.",
            "S_Waves":      "Secondary. Shear. Solid only. Used to detect liquid outer core.",
            "Surface_Waves":"Slowest. Cause most damage.",
        }
    },
    "Atmosphere": {
        "Layers":           {"Troposphere":"0-12km. Weather. Temp decreases with altitude.","Stratosphere":"12-50km. Ozone layer.","Mesosphere":"50-85km.","Thermosphere":"85-600km. Auroras.","Exosphere":"600km+. Merges with space."},
        "Composition":      {"N₂":"78%","O₂":"21%","Ar":"0.93%","CO₂":"0.042%","Others":"trace"},
        "Greenhouse_Effect":"CO₂, CH₄, H₂O, N₂O absorb IR radiation — warm Earth. Natural and enhanced.",
        "Weather_vs_Climate":"Weather: short-term atmospheric conditions. Climate: 30-year averages.",
        "Climate_Zones":    ["Tropical","Subtropical","Temperate","Subarctic","Arctic"],
    },
    "Oceans": {
        "Zones":            {"Epipelagic":"0-200m. Sunlit.","Mesopelagic":"200-1000m. Twilight.","Bathypelagic":"1000-4000m. Midnight.","Abyssopelagic":"4000-6000m.","Hadal":">6000m. Trenches."},
        "Currents":         "Surface: wind-driven. Deep: thermohaline (temperature and salinity differences).",
        "Ocean_Acidification":"CO₂ + H₂O → H₂CO₃. pH dropping. Threatens coral and shellfish.",
        "Tides":            "Caused by Moon's gravity (primarily) and Sun. Spring and neap tides.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 7 — SCIENTIFIC METHOD
# ═══════════════════════════════════════════════════

SCIENTIFIC_METHOD = {
    "Steps": [
        "1. Observe — notice a phenomenon.",
        "2. Question — formulate a testable question.",
        "3. Hypothesis — testable, falsifiable prediction.",
        "4. Experiment — controlled test isolating variables.",
        "5. Analyse — examine data with appropriate statistics.",
        "6. Conclude — support or reject hypothesis.",
        "7. Communicate — peer review and publication.",
        "8. Replicate — independent verification.",
    ],
    "Good_Hypothesis": [
        "Testable — can be tested with observable evidence.",
        "Falsifiable — can potentially be proven wrong (Popper's criterion).",
        "Specific — clearly defined variables.",
        "Parsimonious — simplest explanation (Occam's Razor).",
        "Plausible — consistent with existing knowledge.",
    ],
    "Experimental_Design": {
        "Independent_Variable": "What you change.",
        "Dependent_Variable":   "What you measure.",
        "Control_Variable":     "What you keep constant.",
        "Control_Group":        "No treatment — baseline comparison.",
        "Placebo":              "Inert treatment — controls for psychological effects.",
        "Blind_Study":          "Participants don't know which group they're in.",
        "Double_Blind":         "Neither participants nor researchers know until analysis.",
        "Sample_Size":          "Larger = more statistical power. Power analysis to determine.",
        "Random_Assignment":    "Reduces systematic bias between groups.",
        "Replication":          "Repeat within experiment and across independent studies.",
    },
    "Common_Biases": {
        "Confirmation_Bias":    "Seeking evidence that confirms existing beliefs.",
        "Publication_Bias":     "Positive results more likely published.",
        "Selection_Bias":       "Non-representative sample.",
        "Recall_Bias":          "Inaccurate self-reported past events.",
        "Observer_Bias":        "Expectations influence observations.",
        "Survivorship_Bias":    "Only analysing successes, ignoring failures.",
        "Hawthorne_Effect":     "Subjects behave differently when observed.",
        "P_Hacking":            "Testing until p<0.05 — false positives.",
    },
    "Peer_Review":  "Critical evaluation by independent experts in the field.",
    "Reproducibility_Crisis": "Many published findings fail to replicate. Especially psychology and medicine.",
    "Meta_Analysis": "Statistical combination of multiple studies. More powerful than single study.",
    "Systematic_Review": "Comprehensive, structured review of all evidence on a topic.",
}

def run(query: str) -> str:
    import json
    q = query.lower()

    if "constant" in q or "speed of light" in q or "planck" in q:
        if "all" in q or "list" in q:
            return "\n".join(f"  {k}: {v['value']} {v['unit']}"
                             for k,v in PHYSICAL_CONSTANTS.items())
        for name, data in PHYSICAL_CONSTANTS.items():
            if any(w in name.lower() for w in q.split() if len(w)>3):
                return f"{name}: {data['value']} {data['unit']} ({data['symbol']})"
        return "\n".join(f"  {k} ({v['symbol']}): {v['value']} {v['unit']}"
                         for k,v in list(PHYSICAL_CONSTANTS.items())[:8])

    if "newton" in q or "kinematics" in q or "mechanics" in q:
        return json.dumps(PHYSICS["Classical_Mechanics"]["Newtons_Laws"], indent=2)

    if "thermodynamic" in q or "entropy" in q or "enthalpy" in q:
        return json.dumps(PHYSICS["Thermodynamics"]["Laws"], indent=2)

    if "quantum" in q:
        return json.dumps(PHYSICS["Quantum_Mechanics"]["Key_Principles"], indent=2)

    if "relativity" in q or "einstein" in q:
        return json.dumps(PHYSICS["Relativity"]["Special"], indent=2)

    if "periodic table" in q or "element" in q or "group" in q:
        return json.dumps(CHEMISTRY["Periodic_Table_Groups"], indent=2)

    if "organic" in q or "functional group" in q:
        return json.dumps(CHEMISTRY["Organic_Chemistry"]["Functional_Groups"], indent=2)

    if "cell" in q and "organelle" in q:
        return json.dumps(BIOLOGY["Cell_Biology"]["Organelles"], indent=2)

    if "dna" in q or "gene" in q or "genetics" in q:
        return json.dumps(BIOLOGY["Genetics"]["DNA_Structure"] if "dna" in q
                         else BIOLOGY["Genetics"]["Mendelian_Genetics"], indent=2)

    if "evolution" in q or "natural selection" in q:
        return json.dumps(BIOLOGY["Evolution"], indent=2)

    if "planet" in q or "solar system" in q:
        return json.dumps(ASTRONOMY["Solar_System"]["Planets"], indent=2)

    if "cosmology" in q or "big bang" in q or "dark matter" in q:
        return json.dumps(ASTRONOMY["Cosmology"], indent=2)

    if "earthquake" in q or "plate tectonic" in q or "geology" in q:
        return json.dumps(EARTH_SCIENCES["Geology"]["Plate_Tectonics"], indent=2)

    if "scientific method" in q or "hypothesis" in q or "experiment" in q:
        return "\n".join(SCIENTIFIC_METHOD["Steps"])

    if "bias" in q and "science" in q:
        return json.dumps(SCIENTIFIC_METHOD["Common_Biases"], indent=2)

    if "atmosphere" in q or "greenhouse" in q or "climate" in q:
        return json.dumps(EARTH_SCIENCES["Atmosphere"], indent=2)

    if "biome" in q or "ecosystem" in q or "ecology" in q:
        return json.dumps(BIOLOGY["Ecology"]["Biomes"], indent=2)

    if "chemistry" in q or "bonding" in q or "reaction" in q:
        return json.dumps(CHEMISTRY["Chemical_Bonding"], indent=2)

    return ("Science knowledge ready. Try:\n"
            "  • 'physical constants'\n"
            "  • 'Newton laws'\n"
            "  • 'quantum mechanics principles'\n"
            "  • 'periodic table groups'\n"
            "  • 'organic functional groups'\n"
            "  • 'cell organelles'\n"
            "  • 'DNA genetics'\n"
            "  • 'evolution natural selection'\n"
            "  • 'solar system planets'\n"
            "  • 'Big Bang cosmology'\n"
            "  • 'plate tectonics geology'\n"
            "  • 'scientific method steps'\n"
            "  • 'scientific biases'\n"
            "  • 'atmosphere greenhouse'")

if __name__ == "__main__":
    import json
    print("Physical constants:", len(PHYSICAL_CONSTANTS))
    print("Physics topics:", list(PHYSICS.keys()))
    print("Chemistry topics:", list(CHEMISTRY.keys()))
    print("Biology topics:", list(BIOLOGY.keys()))
    print("\nNewton's Laws:")
    print(json.dumps(PHYSICS["Classical_Mechanics"]["Newtons_Laws"], indent=2))
