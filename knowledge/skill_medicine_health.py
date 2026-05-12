"""
skill_medicine_health.py
─────────────────────────
Deep medicine and health knowledge for your AI.
Covers: Human anatomy, physiology, pharmacology,
        first aid, nutrition, diseases, public health.
Educational reference only — not medical advice.
No external dependencies.
"""

# ═══════════════════════════════════════════════════
#  SECTION 1 — HUMAN ANATOMY
# ═══════════════════════════════════════════════════

ANATOMY = {
    "Body_Systems": {
        "Skeletal":       "206 bones. Support, protection, movement, blood cell production, mineral storage.",
        "Muscular":       "~640 muscles. Movement, posture, heat production. Skeletal/smooth/cardiac.",
        "Nervous":        "Brain, spinal cord, nerves. Control and communication. CNS + PNS.",
        "Cardiovascular": "Heart, blood vessels, blood. Transport oxygen, nutrients, waste.",
        "Respiratory":    "Lungs, airways. Gas exchange — O₂ in, CO₂ out.",
        "Digestive":      "Mouth to anus. Break down food, absorb nutrients, eliminate waste.",
        "Endocrine":      "Glands and hormones. Regulate metabolism, growth, reproduction.",
        "Immune":         "Defend against pathogens. Innate and adaptive immunity.",
        "Urinary":        "Kidneys, bladder. Filter blood, produce urine, regulate fluid balance.",
        "Reproductive":   "Produce gametes, hormones, support reproduction.",
        "Integumentary":  "Skin, hair, nails. Protection, thermoregulation, sensation.",
        "Lymphatic":      "Lymph nodes, spleen, thymus. Immunity, fluid balance.",
    },
    "Major_Organs": {
        "Heart":      "~300g. 4 chambers. Pumps ~5L blood/min. Right side: pulmonary. Left: systemic.",
        "Lungs":      "Left (2 lobes), Right (3 lobes). ~6L capacity. Surface area ~70m².",
        "Liver":      "Largest internal organ (~1.5kg). Detox, bile, protein synthesis, glycogen storage.",
        "Brain":      "~1.3kg. ~86 billion neurons. Frontal/parietal/temporal/occipital lobes + cerebellum.",
        "Kidneys":    "Filter ~180L plasma/day. Produce ~1-2L urine. Regulate blood pressure.",
        "Skin":       "Largest organ by surface area (~2m²). ~4mm thick. 3 layers: epidermis/dermis/hypodermis.",
        "Stomach":    "pH 1.5-3.5 when active. Pepsin breaks proteins. ~1L capacity empty, ~4L full.",
        "Pancreas":   "Exocrine: digestive enzymes. Endocrine: insulin (β cells) and glucagon (α cells).",
        "Small_Intestine":"~6m long. Duodenum, jejunum, ileum. Main site of nutrient absorption.",
        "Large_Intestine":"~1.5m. Water reabsorption, vitamin K/B12 synthesis by bacteria.",
        "Spleen":     "Filters blood. Destroys old red blood cells. Immune reservoir.",
        "Thyroid":    "Butterfly gland, neck. T3/T4 hormones. Regulate metabolism.",
    },
    "Skeletal_Regions": {
        "Axial":      "80 bones. Skull, vertebral column (33 vertebrae), rib cage.",
        "Appendicular":"126 bones. Limbs, shoulder girdle, pelvic girdle.",
        "Bone_Types": {"Long":"Femur, humerus","Short":"Carpals, tarsals",
                       "Flat":"Skull, sternum, scapula","Irregular":"Vertebrae, pelvis"},
        "Joint_Types":{"Fibrous":"Skull sutures. No movement.",
                       "Cartilaginous":"Intervertebral discs. Limited movement.",
                       "Synovial":"Knee, hip, shoulder. Most mobile. Synovial fluid."},
    },
    "Cardiovascular_Detail": {
        "Heart_Chambers":   {"RA":"Right atrium — receives deoxygenated blood from body.",
                             "RV":"Right ventricle — pumps to lungs via pulmonary artery.",
                             "LA":"Left atrium — receives oxygenated blood from lungs.",
                             "LV":"Left ventricle — pumps to body via aorta. Thickest wall."},
        "Valves":           {"Tricuspid":"RA→RV","Pulmonary":"RV→pulmonary artery",
                             "Mitral_Bicuspid":"LA→LV","Aortic":"LV→aorta"},
        "Blood_Pressure":   "Normal: <120/80 mmHg. Systolic/diastolic. Measured in brachial artery.",
        "ECG_Waves":        {"P":"Atrial depolarisation","QRS":"Ventricular depolarisation",
                             "T":"Ventricular repolarisation"},
        "Blood_Composition":{"Plasma":"55%. Water, proteins, electrolytes, hormones.",
                             "RBC":"44%. Erythrocytes. Haemoglobin carries O₂.",
                             "WBC":"<1%. Leukocytes. Immune defence.",
                             "Platelets":"<1%. Thrombocytes. Clotting."},
        "ABO_Blood_Types":  {"A":"A antigens, anti-B antibodies","B":"B antigens, anti-A",
                             "AB":"Both antigens, no antibodies. Universal recipient.",
                             "O":"No antigens, both antibodies. Universal donor."},
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 2 — PHYSIOLOGY
# ═══════════════════════════════════════════════════

PHYSIOLOGY = {
    "Homeostasis": {
        "Definition":   "Maintaining stable internal environment despite external changes.",
        "Mechanisms":   {"Negative_Feedback":"Counteracts change. Most common. Body temperature, blood glucose.",
                         "Positive_Feedback":"Amplifies change. Childbirth contractions, blood clotting, fever."},
        "Examples": {
            "Temperature":  "Normal 37°C. Hypothalamus detects deviation. Shivering/sweating response.",
            "Blood_Glucose":"Normal 4-6 mmol/L. Insulin lowers, glucagon raises.",
            "Blood_pH":     "7.35-7.45. Buffers, respiratory rate, kidney function regulate.",
            "Osmolarity":   "~285 mOsm/kg. ADH and kidneys regulate water balance.",
        }
    },
    "Respiratory_Physiology": {
        "Gas_Exchange":     "Alveoli-capillary interface. O₂ diffuses in, CO₂ diffuses out.",
        "Breathing_Control":"Medulla oblongata. Detects CO₂ (primary) and O₂ levels.",
        "Lung_Volumes":     {"Tidal":"~500ml normal breath","IRV":"~3000ml extra inhale",
                             "ERV":"~1100ml extra exhale","RV":"~1200ml always in lungs",
                             "Vital_Capacity":"~4800ml max exhale after max inhale"},
        "Oxygen_Transport": "Haemoglobin carries 98% O₂. Dissolved in plasma 2%.",
        "Bohr_Effect":      "Lower pH or higher CO₂ → Hb releases O₂ more easily. Aids active tissues.",
    },
    "Nervous_System_Physiology": {
        "Action_Potential": {
            "Resting":      "-70mV. Na⁺ outside, K⁺ inside.",
            "Depolarisation":"Na⁺ rushes in. Reaches +40mV.",
            "Repolarisation":"K⁺ rushes out. Returns to -70mV.",
            "Refractory":   "Brief period — cannot fire again. Ensures one-way propagation.",
            "Myelin":       "Saltatory conduction. 100m/s vs 1m/s unmyelinated.",
        },
        "Synapse_Types":    {"Chemical":"Neurotransmitter release. ACh, dopamine, serotonin, GABA.",
                             "Electrical":"Gap junctions. Fast. Heart muscle, some brain regions."},
        "ANS":              {"Sympathetic":"Fight or flight. Epinephrine. HR↑, pupils dilate, digestion↓.",
                             "Parasympathetic":"Rest and digest. ACh. HR↓, digestion↑, pupils constrict."},
    },
    "Endocrine_System": {
        "Major_Hormones": {
            "Insulin":      "Pancreas β cells. Lowers blood glucose. Promotes glycogen/fat storage.",
            "Glucagon":     "Pancreas α cells. Raises blood glucose. Promotes glycogenolysis.",
            "Cortisol":     "Adrenal cortex. Stress response. Anti-inflammatory. Raises glucose.",
            "Adrenaline":   "Adrenal medulla. Fight-or-flight. HR↑, bronchodilation, vasoconstriction.",
            "Thyroid_T3T4": "Regulate metabolism, growth, development.",
            "Growth_Hormone":"Pituitary. Growth, protein synthesis, fat mobilisation.",
            "Testosterone": "Testes. Male development, muscle mass, libido.",
            "Oestrogen":    "Ovaries. Female development, uterine cycle, bone density.",
            "Progesterone": "Corpus luteum. Uterine preparation, pregnancy maintenance.",
            "ADH":          "Posterior pituitary. Water reabsorption in kidneys.",
            "Aldosterone":  "Adrenal cortex. Na⁺ reabsorption, K⁺ excretion. Blood pressure.",
            "Melatonin":    "Pineal gland. Sleep-wake cycle. Produced in darkness.",
            "Oxytocin":     "Posterior pituitary. Uterine contractions, bonding, milk ejection.",
            "PTH":          "Parathyroid. Raises blood calcium. Activates vitamin D.",
        },
        "Feedback_Examples":{
            "HPG_Axis":     "Hypothalamus→pituitary→gonads. Sex hormone regulation.",
            "HPA_Axis":     "Hypothalamus→pituitary→adrenal. Stress response.",
            "HPT_Axis":     "Hypothalamus→pituitary→thyroid. Metabolism regulation.",
        }
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 3 — COMMON DISEASES
# ═══════════════════════════════════════════════════

DISEASES = {
    "Cardiovascular": {
        "Hypertension": {
            "definition":   "Persistently elevated blood pressure ≥130/80 mmHg.",
            "risk_factors": ["Age","Obesity","High salt","Stress","Genetics","Sedentary lifestyle"],
            "complications":["Stroke","Heart attack","Heart failure","Kidney damage","Retinopathy"],
            "management":   ["Lifestyle changes","ACE inhibitors","Beta-blockers","Diuretics","Calcium channel blockers"],
        },
        "Coronary_Artery_Disease": {
            "definition":   "Atherosclerosis narrows coronary arteries → reduced heart blood flow.",
            "mechanism":    "LDL deposits in arterial walls → plaques → stenosis → ischaemia.",
            "symptoms":     ["Angina (chest pain)","Dyspnoea","Fatigue"],
            "events":       {"STEMI":"ST-elevation MI. Full blockage. Emergency PCI.",
                             "NSTEMI":"Non-ST-elevation. Partial blockage.",
                             "Unstable_Angina":"Unpredictable chest pain. High MI risk."},
            "management":   ["Statins","Antiplatelets (aspirin)","Nitrates","Beta-blockers","PCI/CABG"],
        },
        "Heart_Failure": {
            "types":        {"Systolic":"Reduced ejection fraction. Heart can't pump hard enough.",
                             "Diastolic":"Preserved EF. Heart can't relax to fill properly."},
            "NYHA_Classes": {"I":"No symptoms","II":"Slight limitation","III":"Marked limitation","IV":"Symptoms at rest"},
            "management":   ["ACE inhibitors","Beta-blockers","Diuretics","Cardiac resynchronisation"],
        },
        "Stroke": {
            "Ischaemic":    "87% of strokes. Blood clot blocks artery. Thrombolysis within 4.5h.",
            "Haemorrhagic": "13%. Blood vessel ruptures. Surgery may be needed.",
            "FAST":         "Face drooping, Arm weakness, Speech difficulty, Time to call emergency.",
            "Risk_Factors": ["Hypertension","AF","Diabetes","Smoking","High cholesterol","Age"],
            "TIA":          "Transient Ischaemic Attack — mini stroke. Symptoms resolve <24h. High stroke risk.",
        },
    },
    "Respiratory": {
        "Asthma": {
            "definition":   "Chronic airway inflammation with reversible bronchoconstriction.",
            "triggers":     ["Allergens","Exercise","Cold air","Infections","Stress","NSAIDs"],
            "treatment":    {"Reliever":"Short-acting β₂-agonists (salbutamol). Use when needed.",
                             "Preventer":"Inhaled corticosteroids (beclometasone). Daily."},
        },
        "COPD": {
            "definition":   "Chronic Obstructive Pulmonary Disease. Progressive airflow limitation.",
            "types":        {"Emphysema":"Alveolar destruction. Barrel chest.","Chronic_Bronchitis":"Productive cough 3+ months for 2+ years."},
            "cause":        "Smoking (80%+). Air pollution.",
            "management":   ["Stop smoking","Bronchodilators","ICS","Pulmonary rehab","Oxygen therapy"],
            "GOLD_Stages":  {"I":"Mild FEV1≥80%","II":"Moderate 50-79%","III":"Severe 30-49%","IV":"Very severe <30%"},
        },
        "Pneumonia": {
            "definition":   "Lung parenchyma infection. Alveoli fill with fluid/pus.",
            "types":        {"CAP":"Community-acquired. Strep pneumoniae most common.",
                             "HAP":"Hospital-acquired. More resistant organisms.",
                             "Viral":"COVID-19, influenza, RSV."},
            "signs":        ["Fever","Productive cough","Dyspnoea","Pleuritic chest pain","Crackles on auscultation"],
            "CURB65":       "Confusion/Urea/Resp rate/BP/age≥65. Severity score. ≥3 = hospital.",
        },
    },
    "Metabolic": {
        "Diabetes_Type1": {
            "mechanism":    "Autoimmune destruction of pancreatic β cells. Absolute insulin deficiency.",
            "onset":        "Usually childhood/adolescence. Abrupt.",
            "management":   ["Insulin therapy (basal-bolus)","Carb counting","CGM","Pump therapy"],
            "complications":["DKA — diabetic ketoacidosis (emergency)"],
        },
        "Diabetes_Type2": {
            "mechanism":    "Insulin resistance + relative insulin deficiency.",
            "risk_factors": ["Obesity","Age","Family history","Inactivity","Gestational diabetes"],
            "management":   ["Lifestyle","Metformin first-line","GLP-1 agonists","SGLT2 inhibitors","Insulin if needed"],
            "Complications":"ABCDE: A1c, Blood pressure, Cholesterol, Diabetes education, Eye/foot checks.",
        },
        "Obesity": {
            "BMI":          "Body Mass Index = weight(kg)/height(m)². Overweight ≥25, Obese ≥30.",
            "Complications":["T2DM","CVD","Sleep apnoea","OA","Cancer","NAFLD","Depression"],
            "Management":   ["Lifestyle intervention","CBT","Orlistat","GLP-1 agonists (semaglutide)","Bariatric surgery"],
        },
        "Thyroid_Disorders":{
            "Hypothyroidism":"Low T3/T4. Fatigue, cold intolerance, weight gain, bradycardia. Levothyroxine.",
            "Hyperthyroidism":"High T3/T4. Weight loss, heat intolerance, tachycardia, anxiety. Graves' most common.",
        },
    },
    "Infectious": {
        "Influenza":    "RNA virus. A and B types. Droplet spread. Fever, myalgia, cough. Annual vaccination.",
        "COVID19":      "SARS-CoV-2. ACE2 receptor entry. Wide spectrum: asymptomatic to ARDS.",
        "HIV_AIDS":     "HIV destroys CD4+ T cells. AIDS when CD4 <200 or AIDS-defining illness. ART suppresses.",
        "Tuberculosis": "Mycobacterium tuberculosis. Droplet. Latent vs active. RIPE regimen (6 months).",
        "Malaria":      "Plasmodium parasite. Anopheles mosquito. Fever cycles. ACT treatment.",
        "Sepsis":       "Life-threatening organ dysfunction from infection. qSOFA score. 1-hour bundle.",
        "Meningitis":   "Infection of meninges. Bacterial (emergency) vs viral. Kernig's/Brudzinski's signs.",
    },
    "Cancer": {
        "Hallmarks":    ["Sustained proliferation","Evading growth suppressors","Resisting cell death",
                         "Replicative immortality","Inducing angiogenesis","Activating invasion/metastasis",
                         "Reprogramming energy metabolism","Evading immune destruction"],
        "Staging_TNM":  {"T":"Tumour size/extent","N":"Node involvement","M":"Metastasis present/absent"},
        "Treatment_Types":{
            "Surgery":      "Remove tumour. Curative or palliative.",
            "Radiotherapy": "Ionising radiation damages DNA. External beam or brachytherapy.",
            "Chemotherapy": "Cytotoxic drugs kill rapidly dividing cells. Systemic.",
            "Immunotherapy":"Checkpoint inhibitors (anti-PD1, anti-CTLA4). CAR-T cells.",
            "Targeted":     "Block specific molecular drivers (imatinib for CML, trastuzumab for HER2+).",
            "Hormonal":     "Hormone-sensitive cancers. Breast (tamoxifen), prostate (ADT).",
        },
        "Common_Cancers":{
            "Lung":         "Most cancer deaths globally. 85% NSCLC. Smoking main cause.",
            "Colorectal":   "Adenocarcinoma. Polyp → cancer progression. Screening reduces mortality.",
            "Breast":       "Most common in women. BRCA1/2 genetic risk. Mammography screening.",
            "Prostate":     "Most common male cancer. PSA screening controversial. Often indolent.",
            "Cervical":     "HPV-driven. Pap smear + HPV vaccination prevents most cases.",
        }
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 4 — PHARMACOLOGY
# ═══════════════════════════════════════════════════

PHARMACOLOGY = {
    "Pharmacokinetics": {
        "ADME": {
            "Absorption":   "Drug enters bloodstream. Bioavailability = fraction reaching circulation.",
            "Distribution": "Drug spreads through body. Volume of distribution (Vd).",
            "Metabolism":   "Mainly liver. CYP450 enzymes. First-pass effect reduces oral bioavailability.",
            "Excretion":    "Mainly kidneys. Also bile, lungs, sweat. Half-life determines dosing interval.",
        },
        "Half_Life":        "Time for plasma concentration to halve. 5 half-lives to reach steady state.",
        "Routes": {
            "Oral":         "Convenient. First-pass effect. Slower onset.",
            "IV":           "100% bioavailability. Fastest onset. Emergency use.",
            "IM":           "Moderate speed. Depot formulations possible.",
            "SC":           "Slow absorption. Insulin, vaccines.",
            "Sublingual":   "Rapid. Bypasses first-pass. GTN for angina.",
            "Transdermal":  "Slow sustained release. Patches (nicotine, fentanyl, hormones).",
            "Inhaled":      "Direct to lungs. Asthma inhalers. Fast onset, local effect.",
            "Topical":      "Local skin effect. Minimal systemic absorption.",
        }
    },
    "Pharmacodynamics": {
        "Receptor_Types":   {"Agonist":"Binds and activates receptor.",
                             "Antagonist":"Binds, no activation, blocks agonist.",
                             "Partial_Agonist":"Binds, partial activation. Ceiling effect.",
                             "Inverse_Agonist":"Binds, opposite effect to agonist."},
        "Dose_Response":    {"ED50":"Effective dose in 50% of population.",
                             "LD50":"Lethal dose in 50%.",
                             "Therapeutic_Index":"LD50/ED50. Higher = safer margin."},
        "Drug_Interactions":{"Synergy":"Combined effect > sum of individual effects.",
                             "Antagonism":"Combined effect < sum of individual.",
                             "CYP_Inhibition":"Inhibit CYP enzymes → ↑ other drug levels.",
                             "CYP_Induction":"Induce CYP → ↓ other drug levels."},
    },
    "Drug_Classes": {
        "Analgesics": {
            "WHO_Ladder":   "Step 1: non-opioid (paracetamol, NSAIDs). Step 2: weak opioid. Step 3: strong opioid.",
            "Paracetamol":  "Safe at therapeutic doses. Hepatotoxic in overdose. NAC antidote.",
            "NSAIDs":       "Ibuprofen, aspirin. COX inhibitors. Anti-inflammatory. GI and renal side effects.",
            "Opioids":      "Morphine, codeine, fentanyl. μ-receptor agonists. Dependence risk. Naloxone reverses.",
        },
        "Antibiotics": {
            "Penicillins":  "Beta-lactam. Cell wall synthesis. Gram-positive. Amoxicillin.",
            "Cephalosporins":"Beta-lactam. Broader spectrum. 5 generations.",
            "Macrolides":   "Erythromycin, azithromycin. Protein synthesis. Atypicals.",
            "Fluoroquinolones":"Ciprofloxacin. DNA gyrase. Broad spectrum. Tendinopathy risk.",
            "Tetracyclines":"Doxycycline. Protein synthesis. Atypicals, Lyme disease.",
            "Aminoglycosides":"Gentamicin. Protein synthesis. Gram-negative. Nephro/ototoxic.",
            "Metronidazole":"Anaerobes and protozoa. DNA damage.",
            "Vancomycin":   "MRSA. Cell wall. IV. Monitor levels. Nephrotoxic.",
            "Resistance":   ["MRSA (methicillin-resistant Staph aureus)","ESBL-producing organisms",
                             "Carbapenem-resistant Enterobacteriaceae","VRE"],
        },
        "Cardiovascular_Drugs": {
            "Beta_Blockers":"Atenolol, metoprolol. β-adrenergic block. ↓HR, ↓BP. HF, angina, arrhythmia.",
            "ACE_Inhibitors":"Ramipril, lisinopril. Block angiotensin converting enzyme. ↓BP, ↓preload.",
            "ARBs":         "Losartan. Block angiotensin II receptor. Like ACE-I without cough.",
            "CCBs":         "Amlodipine (dihydropyridine), verapamil. ↓BP, anti-anginal.",
            "Statins":      "Atorvastatin, simvastatin. HMG-CoA reductase inhibitor. ↓LDL. Myopathy risk.",
            "Anticoagulants":{"Warfarin":"Vit K antagonist. INR monitoring. Many interactions.",
                              "DOACs":   "Apixaban, rivaroxaban. Direct Xa/IIa inhibitors. Less monitoring.",
                              "Heparin": "IV/SC. Rapid onset. Protamine reversal."},
            "Antiplatelets":"Aspirin (irreversible COX), clopidogrel (ADP receptor).",
        },
        "Psychiatric_Drugs": {
            "SSRIs":        "Fluoxetine, sertraline. Block serotonin reuptake. Depression, anxiety.",
            "SNRIs":        "Venlafaxine, duloxetine. Serotonin + noradrenaline reuptake block.",
            "TCAs":         "Amitriptyline. Older antidepressants. More side effects. Analgesic use.",
            "MAOIs":        "Phenelzine. Hypertensive crisis with tyramine foods.",
            "Antipsychotics":{"Typical":"Haloperidol. D2 block. EPS side effects.",
                              "Atypical":"Olanzapine, quetiapine. D2+5HT2A. Metabolic effects."},
            "Mood_Stabilisers":"Lithium (narrow TI, renal monitoring), valproate, lamotrigine.",
            "Benzodiazepines":"GABA-A potentiation. Anxiety, seizures. Dependence risk. Flumazenil reversal.",
        }
    },
    "Prescribing_Safety": [
        "Check allergies before prescribing.",
        "Check renal/hepatic function — adjust doses.",
        "Check for drug interactions — use BNF/clinical decision support.",
        "Prescribe by generic name where possible.",
        "Start low, go slow for elderly patients.",
        "Review medication lists regularly — deprescribe where appropriate.",
        "Counsel patients on side effects and adherence.",
        "Document indication, dose, duration, and review date.",
    ]
}

# ═══════════════════════════════════════════════════
#  SECTION 5 — NUTRITION
# ═══════════════════════════════════════════════════

NUTRITION = {
    "Macronutrients": {
        "Carbohydrates": {
            "Energy":       "4 kcal/g",
            "Types":        {"Simple":"Mono/disaccharides. Quick energy. Glucose, fructose, sucrose.",
                             "Complex":"Polysaccharides. Starch, glycogen, fibre.",
                             "Fibre":  "Insoluble (gut transit) + Soluble (cholesterol, blood sugar)."},
            "Recommended":  "45-65% of total energy intake.",
        },
        "Proteins": {
            "Energy":       "4 kcal/g",
            "Functions":    "Structure, enzymes, hormones, immune, transport, energy.",
            "Essential_AAs":"9 cannot be synthesised: histidine, isoleucine, leucine, lysine, methionine, phenylalanine, threonine, tryptophan, valine.",
            "Recommended":  "0.8g/kg/day. Athletes: 1.2-2.0g/kg.",
            "Complete":     "Animal proteins contain all essential AAs. Most plant proteins do not.",
        },
        "Fats": {
            "Energy":       "9 kcal/g",
            "Types":        {"Saturated":"Solid at room temp. Animal fat, coconut oil. Limit.",
                             "Monounsaturated":"Olive oil, avocado. Beneficial.",
                             "Polyunsaturated":"Omega-3 (EPA/DHA - fish) and omega-6. Essential.",
                             "Trans":    "Partially hydrogenated. Avoid. Worst for CVD."},
            "Recommended":  "20-35% of energy. <10% saturated. Minimise trans.",
        }
    },
    "Micronutrients": {
        "Key_Vitamins": {
            "A":    "Retinol. Vision, immunity, cell growth. Liver, dairy, orange/yellow veg.",
            "B12":  "Cobalamin. Nerve function, red blood cells. Animal products only. Vegans supplement.",
            "B9":   "Folate. DNA synthesis, neural tube development. Leafy greens, fortified foods.",
            "C":    "Ascorbic acid. Antioxidant, collagen, iron absorption. Citrus, peppers.",
            "D":    "Calciferol. Calcium absorption, bone, immunity. Sunlight, oily fish, fortified foods.",
            "E":    "Tocopherol. Antioxidant, cell membranes. Nuts, seeds, oils.",
            "K":    "Blood clotting, bone metabolism. Green leafy veg. Warfarin antagonist.",
        },
        "Key_Minerals": {
            "Calcium":   "Bone/teeth, nerve/muscle function. 1000mg/day. Dairy, leafy greens.",
            "Iron":      "Haemoglobin, oxygen transport. Haem iron (meat) better absorbed than non-haem.",
            "Zinc":      "Immune function, wound healing, protein synthesis. Meat, legumes.",
            "Magnesium": "300+ enzyme reactions, muscle/nerve function. Nuts, seeds, dark chocolate.",
            "Potassium": "Blood pressure, fluid balance, nerve function. Bananas, potatoes, leafy greens.",
            "Sodium":    "Fluid balance, nerve/muscle. Limit to <2g/day (5g salt). BP risk.",
            "Iodine":    "Thyroid hormone synthesis. Seafood, dairy, iodised salt.",
            "Selenium":  "Antioxidant, thyroid function. Brazil nuts (2-3/day = DV), seafood.",
        },
        "Deficiency_Diseases": {
            "Scurvy":       "Vitamin C deficiency. Bleeding gums, poor wound healing.",
            "Rickets":      "Vitamin D/calcium deficiency. Soft, deformed bones in children.",
            "Anaemia":      "Iron, B12, or folate deficiency. Fatigue, pallor, dyspnoea.",
            "Beriberi":     "Thiamine (B1) deficiency. Wet (cardiac) or dry (neurological).",
            "Pellagra":     "Niacin (B3) deficiency. Dermatitis, diarrhoea, dementia.",
            "Night_Blindness":"Vitamin A deficiency. Leading cause of preventable blindness.",
            "Goitre":       "Iodine deficiency. Thyroid enlargement.",
        }
    },
    "Dietary_Patterns": {
        "Mediterranean":    "High fruit/veg/whole grains/olive oil/fish. Low red meat. Strong CVD evidence.",
        "DASH":             "Dietary Approaches to Stop Hypertension. Low sodium, high K+/Ca/Mg.",
        "Plant_Based":      "Reduces T2DM, CVD, cancer risk. Supplement B12, D, omega-3, iron.",
        "Low_Carb/Keto":    "Ketosis. Effective for T2DM remission, weight loss short-term.",
        "Intermittent_Fasting":"16:8, 5:2. Metabolic benefits. No strong superiority over caloric restriction.",
        "Caloric_Needs":    "Basal Metabolic Rate + activity. Mifflin-St Jeor equation estimates BMR.",
    },
    "BMR_Formula": {
        "Mifflin_St_Jeor": {
            "Male":   "BMR = 10W + 6.25H - 5A + 5   (W=kg, H=cm, A=age)",
            "Female": "BMR = 10W + 6.25H - 5A - 161",
        },
        "Activity_Multipliers": {
            "Sedentary":    "BMR × 1.2",
            "Lightly_Active":"BMR × 1.375",
            "Moderately":   "BMR × 1.55",
            "Very_Active":  "BMR × 1.725",
            "Extra_Active": "BMR × 1.9",
        }
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 6 — FIRST AID
# ═══════════════════════════════════════════════════

FIRST_AID = {
    "CPR_Adult": {
        "Chain_of_Survival":["Early recognition and call for help","Early CPR",
                             "Early defibrillation","Advanced care","Post-resuscitation care"],
        "Steps": [
            "1. Ensure scene safety.",
            "2. Check responsiveness — tap shoulders, shout.",
            "3. Call emergency services (or send someone).",
            "4. Open airway — head-tilt chin-lift.",
            "5. Check for normal breathing (<10 seconds).",
            "6. Start chest compressions: 30 compressions.",
            "7. Give 2 rescue breaths (trained) or compression-only CPR.",
            "8. Rate: 100-120/min. Depth: 5-6cm adult.",
            "9. Continue 30:2 until help arrives or AED ready.",
        ],
        "AED":  "Switch on, follow voice prompts, ensure no one touching patient before shock.",
        "Children":"15:2 ratio for trained rescuers. Gentler compressions.",
        "Infants":  "2-finger compressions on sternum. Breath gently into mouth and nose.",
    },
    "Choking": {
        "Adult_Conscious": [
            "1. Encourage coughing.",
            "2. 5 back blows between shoulder blades.",
            "3. 5 abdominal thrusts (Heimlich): thrust inward and upward.",
            "4. Alternate back blows and abdominal thrusts.",
            "5. If unconscious: CPR (may dislodge object).",
        ],
        "Infant":   "5 back blows, 5 chest thrusts (NOT abdominal). Head down.",
        "Pregnant": "Chest thrusts instead of abdominal thrusts.",
    },
    "Bleeding_Control": [
        "Apply direct pressure with clean cloth.",
        "Maintain pressure — do not remove cloth if soaked (add more on top).",
        "Elevate limb above heart if possible.",
        "Tourniquet for life-threatening limb bleed — note time applied.",
        "Wound packing for deep wounds.",
        "Call emergency services for severe bleeding.",
    ],
    "Burns": {
        "Classification":   {"Superficial":"Red, painful. Epidermis only. Sunburn.",
                             "Partial_Thickness":"Blisters, very painful. Epidermis + dermis.",
                             "Full_Thickness":"White/brown/black, painless (nerve damage). All layers."},
        "First_Aid":        ["Cool with cool running water 20 minutes.",
                             "Do NOT use ice, butter, or toothpaste.",
                             "Remove jewellery near burn.",
                             "Cover with cling film or clean non-fluffy material.",
                             "Hospital if >1% BSA, face, hands, genitals, or full thickness."],
        "Rule_of_Nines":    "Head 9%, each arm 9%, chest 9%, abdomen 9%, each leg 18%, back 18%, perineum 1%.",
    },
    "Fractures": [
        "Immobilise the injury — do not try to straighten.",
        "Apply padding and splint in position found.",
        "Check circulation below fracture (pulse, sensation, movement).",
        "Open fracture: cover wound with sterile dressing, do not push bone back in.",
        "Elevate if possible. Ice pack (not directly on skin).",
        "Seek medical attention — X-ray needed.",
    ],
    "Shock": {
        "Types":    {"Hypovolaemic":"Blood/fluid loss. Pale, cool, clammy, tachycardic, hypotensive.",
                     "Cardiogenic": "Heart failure. Low output.",
                     "Distributive":"Septic/anaphylactic/neurogenic. Vasodilation.",
                     "Obstructive": "Tension pneumothorax, PE, cardiac tamponade."},
        "General_Management": [
            "Lay patient flat, raise legs if no spinal injury.",
            "Keep warm, do not give food or drink.",
            "Treat the cause.",
            "Call emergency services.",
            "Monitor breathing and consciousness.",
        ],
        "Anaphylaxis": ["Adrenaline (epinephrine) IM 0.5mg in anterolateral thigh.",
                        "Call 999/911 immediately.","Position: sit up if breathing difficulty, lie flat if shock.",
                        "Antihistamines and steroids are secondary.","Observe 6-12 hours minimum after adrenaline."],
    },
    "RICE_for_Sprains": {
        "R": "Rest — stop activity, avoid weight bearing.",
        "I": "Ice — 15-20 min every 2h for 48h. Not directly on skin.",
        "C": "Compression — bandage to reduce swelling.",
        "E": "Elevation — above heart level.",
    },
    "Poisoning": [
        "Do not induce vomiting unless specifically directed by poison control.",
        "Call poison control centre or emergency services.",
        "Identify the substance if possible.",
        "Keep person calm and still.",
        "If unconscious and breathing: recovery position.",
        "Activated charcoal — within 1 hour if directed by medical professional.",
    ]
}

# ═══════════════════════════════════════════════════
#  SECTION 7 — PUBLIC HEALTH
# ═══════════════════════════════════════════════════

PUBLIC_HEALTH = {
    "Key_Metrics": {
        "Incidence":        "Number of NEW cases in a population over a time period.",
        "Prevalence":       "Total existing cases at a point in time.",
        "Mortality_Rate":   "Deaths per 100,000 population per year.",
        "CFR":              "Case Fatality Rate = deaths / confirmed cases.",
        "IFR":              "Infection Fatality Rate = deaths / all infections (inc undetected).",
        "R0":               "Basic reproduction number — average cases per case in naive population.",
        "Rt":               "Effective reproduction number at time t. <1 = declining epidemic.",
        "Herd_Immunity":    "Threshold = 1 - 1/R0. R0=2 → 50%. R0=15 (measles) → 93%.",
        "NNT":              "Number Needed to Treat — patients treated to prevent 1 outcome.",
        "NNH":              "Number Needed to Harm — patients treated for 1 adverse outcome.",
        "ARR":              "Absolute Risk Reduction. RRR × control event rate.",
        "RRR":              "Relative Risk Reduction. (CER-EER)/CER.",
    },
    "Vaccination": {
        "Types": {
            "Live_Attenuated":"Weakened pathogen. Strong immunity. MMR, yellow fever, varicella.",
            "Inactivated":   "Killed pathogen. Flu (injected), polio (Salk), hepatitis A.",
            "Subunit":       "Purified protein. Hepatitis B, pertussis component, HPV.",
            "Toxoid":        "Inactivated toxin. Tetanus, diphtheria.",
            "mRNA":          "Encodes antigen protein. COVID-19 (Pfizer/Moderna). No DNA integration.",
            "Viral_Vector":  "Adenovirus delivers antigen gene. COVID-19 (AstraZeneca, J&J).",
        },
        "Schedule_Principles": [
            "Primary series in infancy when maternal antibodies wane.",
            "Boosters maintain immunity over time.",
            "Catch-up schedules for missed doses.",
            "Vulnerable groups: elderly, immunocompromised, pregnant — tailored recommendations.",
        ],
        "Vaccine_Safety":   "Post-marketing surveillance. VAERS, Yellow Card. Causality vs coincidence.",
    },
    "Epidemiology_Study_Types": {
        "RCT":              "Gold standard. Random assignment. Controls confounding. Highest causality evidence.",
        "Cohort":           "Follow exposed vs unexposed over time. Incidence, relative risk.",
        "Case_Control":     "Compare cases vs controls. Odds ratio. Good for rare diseases.",
        "Cross_Sectional":  "Snapshot. Prevalence. Can't determine causality.",
        "Ecological":       "Group-level data. Risk of ecological fallacy.",
        "Systematic_Review":"Synthesise all evidence. Less bias than individual studies.",
        "Meta_Analysis":    "Statistical pooling of studies. Larger effective sample size.",
        "Hierarchy":        "Systematic review > RCT > Cohort > Case-control > Cross-sectional > Expert opinion.",
    },
    "Global_Health_Burden": {
        "Leading_Causes_Death": ["Ischaemic heart disease","Stroke","COPD","Lower respiratory infections",
                                  "Neonatal conditions","Alzheimer's","Trachea/bronchus/lung cancers",
                                  "Diabetes mellitus","Diarrhoeal diseases","Kidney disease"],
        "DALYs":            "Disability-Adjusted Life Years. Years of healthy life lost.",
        "SDG_3":            "Good health and well-being. UHC, maternal/child health, pandemic response.",
        "WHO_Functions":    ["Global health leadership","Research agenda","Standards and norms",
                             "Policy options","Technical support","Monitoring health trends"],
    }
}

def run(query: str) -> str:
    import json
    q = query.lower()

    if "anatomy" in q or "organ" in q or "body system" in q:
        if "heart" in q or "cardiovascular" in q:
            return json.dumps(ANATOMY["Cardiovascular_Detail"], indent=2)
        if "bone" in q or "skeletal" in q or "joint" in q:
            return json.dumps(ANATOMY["Skeletal_Regions"], indent=2)
        if "major organ" in q:
            return json.dumps(ANATOMY["Major_Organs"], indent=2)
        return json.dumps(list(ANATOMY["Body_Systems"].keys()), indent=2)

    if "homeostasis" in q or "physiology" in q or "hormone" in q:
        if "hormone" in q or "endocrine" in q:
            return json.dumps(PHYSIOLOGY["Endocrine_System"]["Major_Hormones"], indent=2)
        if "nervous" in q or "action potential" in q:
            return json.dumps(PHYSIOLOGY["Nervous_System_Physiology"]["Action_Potential"], indent=2)
        return json.dumps(PHYSIOLOGY["Homeostasis"], indent=2)

    if "disease" in q or "condition" in q or "illness" in q:
        if "heart" in q or "cardiac" in q or "cardio" in q:
            return json.dumps({k:v.get("definition","") for k,v in DISEASES["Cardiovascular"].items()}, indent=2)
        if "cancer" in q or "tumour" in q or "oncol" in q:
            return json.dumps(DISEASES["Cancer"]["Treatment_Types"], indent=2)
        if "diabetes" in q:
            return json.dumps(DISEASES["Metabolic"]["Diabetes_Type2"], indent=2)
        if "lung" in q or "respir" in q or "asthma" in q or "copd" in q:
            return json.dumps({k:v.get("definition","") for k,v in DISEASES["Respiratory"].items()}, indent=2)
        if "infect" in q or "bacteria" in q or "virus" in q:
            return json.dumps(DISEASES["Infectious"], indent=2)
        return "\n".join(f"  {cat}: {', '.join(DISEASES[cat].keys())}" for cat in DISEASES)

    if "drug" in q or "medication" in q or "pharmacol" in q or "antibiotic" in q:
        if "antibiotic" in q or "antibacteri" in q:
            return json.dumps(PHARMACOLOGY["Drug_Classes"]["Antibiotics"], indent=2)
        if "heart" in q or "cardiovascular" in q or "statin" in q or "antihypertensive" in q:
            return json.dumps(PHARMACOLOGY["Drug_Classes"]["Cardiovascular_Drugs"], indent=2)
        if "analgesic" in q or "pain" in q or "opioid" in q:
            return json.dumps(PHARMACOLOGY["Drug_Classes"]["Analgesics"], indent=2)
        if "adme" in q or "kinetics" in q or "absorption" in q:
            return json.dumps(PHARMACOLOGY["Pharmacokinetics"]["ADME"], indent=2)
        if "psychiatric" in q or "antidepressant" in q or "ssri" in q:
            return json.dumps(PHARMACOLOGY["Drug_Classes"]["Psychiatric_Drugs"], indent=2)
        return json.dumps(PHARMACOLOGY["Prescribing_Safety"], indent=2)

    if "nutrition" in q or "vitamin" in q or "mineral" in q or "diet" in q or "calori" in q:
        if "vitamin" in q:
            return json.dumps(NUTRITION["Micronutrients"]["Key_Vitamins"], indent=2)
        if "mineral" in q:
            return json.dumps(NUTRITION["Micronutrients"]["Key_Minerals"], indent=2)
        if "deficien" in q:
            return json.dumps(NUTRITION["Micronutrients"]["Deficiency_Diseases"], indent=2)
        if "bmr" in q or "calor" in q or "energy" in q:
            return json.dumps(NUTRITION["BMR_Formula"], indent=2)
        if "diet" in q or "eating" in q or "pattern" in q:
            return json.dumps(NUTRITION["Dietary_Patterns"], indent=2)
        return json.dumps({k:v["Energy"] for k,v in NUTRITION["Macronutrients"].items()}, indent=2)

    if "first aid" in q or "cpr" in q or "choking" in q or "bleed" in q or "burn" in q:
        if "cpr" in q or "resuscit" in q or "cardiac arrest" in q:
            return "\n".join(f"  {s}" for s in FIRST_AID["CPR_Adult"]["Steps"])
        if "chok" in q:
            return "\n".join(f"  {s}" for s in FIRST_AID["Choking"]["Adult_Conscious"])
        if "bleed" in q:
            return "\n".join(f"  {s}" for s in FIRST_AID["Bleeding_Control"])
        if "burn" in q:
            return "\n".join(f"  {s}" for s in FIRST_AID["Burns"]["First_Aid"])
        if "anaphylax" in q or "allergic" in q:
            return "\n".join(f"  {s}" for s in FIRST_AID["Shock"]["Anaphylaxis"])
        if "fracture" in q or "broken bone" in q:
            return "\n".join(f"  {s}" for s in FIRST_AID["Fractures"])
        return json.dumps(list(FIRST_AID.keys()), indent=2)

    if "public health" in q or "epidemiol" in q or "vaccine" in q or "prevalence" in q:
        if "vaccine" in q or "vaccination" in q or "immunis" in q:
            return json.dumps(PHARMACOLOGY["Drug_Classes"].get(
                "Vaccines", FIRST_AID["Shock"]["Anaphylaxis"]), indent=2) if False \
                else json.dumps(PUBLIC_HEALTH["Vaccination"]["Types"], indent=2)
        if "study" in q or "rct" in q or "cohort" in q or "research method" in q:
            return json.dumps(PUBLIC_HEALTH["Epidemiology_Study_Types"], indent=2)
        if "metric" in q or "incidence" in q or "r0" in q or "herd" in q:
            return json.dumps(PUBLIC_HEALTH["Key_Metrics"], indent=2)
        return json.dumps(PUBLIC_HEALTH["Global_Health_Burden"]["Leading_Causes_Death"], indent=2)

    return ("Medicine & health knowledge ready. Try:\n"
            "  • 'body systems anatomy'\n"
            "  • 'major organs'\n"
            "  • 'heart cardiovascular anatomy'\n"
            "  • 'homeostasis physiology'\n"
            "  • 'endocrine hormones'\n"
            "  • 'cardiovascular diseases'\n"
            "  • 'diabetes disease'\n"
            "  • 'cancer treatment types'\n"
            "  • 'antibiotic drug classes'\n"
            "  • 'ADME pharmacokinetics'\n"
            "  • 'vitamins nutrition'\n"
            "  • 'BMR calorie calculator'\n"
            "  • 'Mediterranean diet'\n"
            "  • 'CPR first aid'\n"
            "  • 'anaphylaxis treatment'\n"
            "  • 'vaccine types'\n"
            "  • 'epidemiology study types'\n"
            "  • 'public health metrics R0'")

if __name__ == "__main__":
    import json
    print("Body systems:", len(ANATOMY["Body_Systems"]))
    print("Diseases covered:", list(DISEASES.keys()))
    print("Drug classes:", list(PHARMACOLOGY["Drug_Classes"].keys()))
    print("Key vitamins:", len(NUTRITION["Micronutrients"]["Key_Vitamins"]))
