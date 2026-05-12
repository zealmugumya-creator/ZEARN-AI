"""
skill_psychology_knowledge.py
──────────────────────────────
Deep psychology and human behaviour knowledge for your AI.
Covers: Cognitive psychology, social psychology, developmental,
        clinical concepts, neuroscience basics, decision making,
        mental health literacy, research methods in psychology.
No external dependencies.
"""

# ═══════════════════════════════════════════════════
#  SECTION 1 — CORE PSYCHOLOGY BRANCHES
# ═══════════════════════════════════════════════════

PSYCHOLOGY_BRANCHES = {
    "Cognitive":        "Memory, attention, perception, reasoning, language, problem solving.",
    "Social":           "How people think, feel, and behave in social contexts.",
    "Developmental":    "Psychological growth across the lifespan.",
    "Clinical":         "Assessment and treatment of mental health disorders.",
    "Neuropsychology":  "Brain-behaviour relationships. Effects of brain damage.",
    "IO":               "Industrial-Organisational. Workplace behaviour and performance.",
    "Health":           "Psychological factors in physical health and illness.",
    "Forensic":         "Psychology in legal/criminal contexts.",
    "Educational":      "Learning, teaching, and educational environments.",
    "Positive":         "Human strengths, flourishing, and wellbeing. Seligman.",
    "Evolutionary":     "Behaviour shaped by natural selection and adaptation.",
    "Cross_Cultural":   "How culture shapes psychological processes.",
    "Behavioural":      "Observable behaviour, conditioning, reinforcement. Skinner, Watson.",
    "Humanistic":       "Human potential, self-actualisation. Maslow, Rogers.",
    "Psychodynamic":    "Unconscious processes, childhood experiences. Freud.",
}

# ═══════════════════════════════════════════════════
#  SECTION 2 — COGNITIVE PSYCHOLOGY
# ═══════════════════════════════════════════════════

COGNITIVE_PSYCHOLOGY = {
    "Memory": {
        "Sensory":          "< 1 second. All sensory input. Iconic (visual) and echoic (auditory).",
        "Working_Memory":   "~20-30 seconds. ~7±2 items (Miller's Law). Active processing.",
        "Long_Term":        "Potentially unlimited. Years. Declarative and non-declarative.",
        "Declarative": {
            "Episodic":     "Personal events with time and place context.",
            "Semantic":     "General knowledge and facts without context.",
        },
        "Non_Declarative":  "Procedural (skills), priming, conditioning.",
        "Encoding_Strategies":{
            "Elaborative":  "Connect to existing knowledge — deepest processing.",
            "Imagery":      "Visual mental images enhance memory.",
            "Chunking":     "Group items into meaningful units (phone number chunks).",
            "Spaced_Rep":   "Review at increasing intervals — most efficient learning.",
            "Testing_Effect":"Retrieving information strengthens memory more than re-reading.",
            "Interleaving": "Mix topics during study — harder but more durable.",
        },
        "Forgetting": {
            "Decay":            "Memories fade without use.",
            "Interference":     "Proactive (old→new) or retroactive (new→old).",
            "Retrieval_Failure":"Memory exists but can't be accessed (tip-of-tongue).",
            "Motivated":        "Repression of threatening memories.",
            "Source_Monitoring":"Confusion about origin of memory.",
        },
        "False_Memory":     "Memories of events that didn't happen. Loftus misinformation effect.",
    },
    "Attention": {
        "Selective":        "Focus on one stimulus while ignoring others.",
        "Divided":          "Attending to multiple tasks simultaneously.",
        "Sustained":        "Maintaining focus over time (vigilance).",
        "Executive":        "Top-down control over attention — frontal lobes.",
        "Inattentional_Blindness":"Failing to notice unexpected stimuli when focused elsewhere.",
        "Change_Blindness": "Failing to detect changes when attention shifts.",
        "Cocktail_Party":   "Ability to focus on one voice in noisy environment.",
        "Stroop_Effect":    "Interference when word meaning conflicts with ink colour.",
    },
    "Perception": {
        "Gestalt_Principles":{
            "Proximity":    "Nearby elements grouped together.",
            "Similarity":   "Similar elements grouped.",
            "Closure":      "We complete incomplete figures.",
            "Continuity":   "We prefer continuous patterns.",
            "Figure_Ground":"We separate objects from backgrounds.",
            "Symmetry":     "We prefer symmetrical interpretations.",
        },
        "Top_Down":         "Prior knowledge and expectations guide perception.",
        "Bottom_Up":        "Raw sensory data drives perception.",
        "Perceptual_Set":   "Predisposition to perceive in certain ways based on expectations.",
        "Depth_Cues":       {
            "Binocular":    "Retinal disparity, convergence.",
            "Monocular":    "Linear perspective, relative size, texture gradient, overlap, motion parallax.",
        }
    },
    "Reasoning_and_Problem_Solving": {
        "Deductive":        "From general to specific. Valid if premises true.",
        "Inductive":        "From specific to general. Probable not certain.",
        "Abductive":        "Best explanation for observations. Medical diagnosis.",
        "Heuristics": {
            "Availability": "Judge likelihood by ease of recall.",
            "Representativeness":"Judge by similarity to prototype.",
            "Anchoring":    "Over-reliance on first piece of information.",
            "Affect":       "Emotional state influences judgments.",
        },
        "Cognitive_Biases": {
            "Confirmation": "Seek info confirming existing beliefs.",
            "Dunning_Kruger":"Less competent people overestimate their ability.",
            "Sunk_Cost":    "Continue because of past investment, not future value.",
            "Optimism":     "Overestimate probability of positive events.",
            "Planning_Fallacy":"Underestimate time and cost of projects.",
            "Fundamental_Attribution":"Overattribute behaviour to character vs situation.",
            "Hindsight":    "'I knew it all along' after learning outcome.",
            "Status_Quo":   "Prefer current state of affairs.",
            "Framing":      "Decisions differ based on how options are presented.",
            "Just_World":   "Belief that people get what they deserve.",
        },
        "Problem_Solving_Strategies":{
            "Algorithm":    "Step-by-step procedure. Always works. Slow.",
            "Heuristic":    "Rule of thumb. Faster. Not always correct.",
            "Insight":      "Sudden 'aha' solution. Restructuring the problem.",
            "Means_End":    "Reduce gap between current and goal state.",
            "Working_Backward":"Start from goal and work back.",
            "Analogy":      "Solve new problem by mapping to solved one.",
        }
    },
    "Intelligence": {
        "Spearman_g":       "General intelligence factor underlying all cognitive abilities.",
        "Fluid_Crystallised":"Fluid: novel reasoning ability. Crystallised: accumulated knowledge.",
        "Multiple_Intelligences":"Gardner: linguistic, logical-maths, spatial, musical, bodily, interpersonal, intrapersonal, naturalistic.",
        "Triarchic":        "Sternberg: analytical, creative, practical.",
        "Emotional_IQ":     "Recognise, understand, manage emotions in self and others. Goleman.",
        "Flynn_Effect":     "IQ scores rising ~3 points per decade over 20th century.",
        "Nature_Nurture":   "Both genes and environment influence intelligence. Heritability ~50%.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 3 — SOCIAL PSYCHOLOGY
# ═══════════════════════════════════════════════════

SOCIAL_PSYCHOLOGY = {
    "Key_Experiments": {
        "Milgram_Obedience":    "65% delivered max shock when ordered by authority. Obedience to authority.",
        "Stanford_Prison":      "Guards became abusive, prisoners passive. Situational power (Zimbardo 1971).",
        "Asch_Conformity":      "75% conformed at least once to obviously wrong group answer.",
        "Bystander_Effect":     "Less likely to help when others present. Diffusion of responsibility.",
        "Robbers_Cave":         "Intergroup conflict from competition; resolved by superordinate goals.",
        "Bobo_Doll":            "Children imitate aggressive behaviour. Social learning (Bandura).",
        "Halo_Effect":          "Attractive people judged more intelligent, competent (Thorndike 1920).",
        "Fundamental_Attribution":"Jones & Harris — attribute Castro essays to writer's beliefs despite situation.",
        "Cognitive_Dissonance": "Festinger: rationalise behaviour to reduce inconsistency.",
    },
    "Attitude_and_Persuasion": {
        "Components":           "ABC: Affective (feelings), Behavioural (actions), Cognitive (beliefs).",
        "Elaboration_Likelihood":{
            "Central_Route":    "High motivation: careful evaluation of arguments.",
            "Peripheral_Route": "Low motivation: superficial cues (attractiveness, liking).",
        },
        "Cognitive_Dissonance": "Discomfort from inconsistent cognitions → change attitude or behaviour.",
        "Inoculation_Theory":   "Expose to weak counter-arguments to build resistance to persuasion.",
        "Mere_Exposure":        "Familiarity increases liking (Zajonc).",
    },
    "Group_Dynamics": {
        "Social_Facilitation":  "Perform better on easy tasks, worse on hard tasks when observed.",
        "Social_Loafing":       "Less effort when part of a group. Reduced accountability.",
        "Deindividuation":      "Loss of self-awareness in groups → disinhibited behaviour.",
        "Groupthink":           "Cohesive group prioritises consensus over critical evaluation.",
        "Symptoms_Groupthink":  ["Illusion of invulnerability","Collective rationalisation",
                                  "Belief in moral superiority","Stereotyped out-group views",
                                  "Self-censorship","Illusion of unanimity"],
        "Minority_Influence":   "Consistent minorities can change majority views (Moscovici).",
        "Social_Identity":      "Self-concept from group membership. In-group favouritism.",
    },
    "Interpersonal_Attraction": {
        "Proximity":            "Physical closeness increases liking (MERE exposure + familiarity).",
        "Similarity":           "Similar attitudes, values, personality → attraction.",
        "Physical_Attractiveness":"Strong effect especially initially. Halo effect.",
        "Reciprocity":          "We like people who like us.",
        "Triangular_Love":      "Sternberg: intimacy + passion + commitment.",
        "Attachment_Styles":    {
            "Secure":           "Comfortable with intimacy and independence.",
            "Anxious":          "Fear of abandonment, clingy, need reassurance.",
            "Avoidant":         "Uncomfortable with closeness, values independence highly.",
            "Disorganised":     "Inconsistent, confused responses to intimacy.",
        }
    },
    "Prejudice_and_Discrimination": {
        "Definitions":  {
            "Stereotype":   "Cognitive: generalised beliefs about a group.",
            "Prejudice":    "Affective: negative feelings toward a group.",
            "Discrimination":"Behavioural: differential treatment of a group.",
        },
        "Causes":       ["Social categorisation","In-group/out-group dynamics",
                         "Realistic group conflict theory","Authoritarian personality",
                         "Stereotype threat (Steele)","Implicit bias (IAT)"],
        "Reduction":    ["Contact hypothesis — positive equal-status contact",
                         "Superordinate goals","Education and perspective-taking",
                         "Institutional norms against discrimination","Jigsaw classroom"],
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 4 — DEVELOPMENTAL PSYCHOLOGY
# ═══════════════════════════════════════════════════

DEVELOPMENTAL = {
    "Piaget_Cognitive_Stages": {
        "Sensorimotor":     "0-2 years. Object permanence. Learns through senses and movement.",
        "Preoperational":   "2-7 years. Symbolic thinking. Egocentrism. No conservation.",
        "Concrete_Operational":"7-11 years. Conservation. Logical thinking about concrete things.",
        "Formal_Operational":"12+. Abstract and hypothetical reasoning.",
    },
    "Vygotsky": {
        "ZPD":              "Zone of Proximal Development — gap between can do alone and with help.",
        "Scaffolding":      "Temporary support that enables learner to achieve more.",
        "Social_Learning":  "Learning through interaction, not just internal development.",
        "Language_Thought": "Language shapes thought; thought development tied to social interaction.",
    },
    "Erikson_Psychosocial": {
        "Trust_vs_Mistrust":        "0-1 yr. Hope. Reliable caregiver → trust.",
        "Autonomy_vs_Shame":        "1-3 yr. Will. Encourage independence → confidence.",
        "Initiative_vs_Guilt":      "3-6 yr. Purpose. Allow exploration → initiative.",
        "Industry_vs_Inferiority":  "6-12 yr. Competence. Success in tasks → industry.",
        "Identity_vs_Confusion":    "12-18 yr. Fidelity. Identity exploration.",
        "Intimacy_vs_Isolation":    "Young adult. Love. Form close relationships.",
        "Generativity_vs_Stagnation":"Middle age. Care. Contributing to society.",
        "Integrity_vs_Despair":     "Late adulthood. Wisdom. Looking back with satisfaction.",
    },
    "Attachment_Theory": {
        "Bowlby":           "Attachment system evolved for protection. Internal working models.",
        "Strange_Situation":"Ainsworth. Assessed infant attachment: secure, anxious, avoidant, disorganised.",
        "Secure_Base":      "Caregiver as safe base for exploration.",
        "Critical_Period":  "Sensitive period for attachment formation.",
        "Adult_Attachment": "Childhood patterns predict adult relationships.",
    },
    "Moral_Development": {
        "Kohlberg": {
            "Pre_Conventional":"Avoid punishment, get rewards. Egocentric.",
            "Conventional":    "Follow rules, please others, law and order.",
            "Post_Conventional":"Social contracts, universal ethical principles.",
        },
        "Gilligan":         "Care ethics — moral decisions based on relationships, not just rules.",
        "Moral_Foundations": {
            "Care":         "Harm/care. Protect vulnerable.",
            "Fairness":     "Reciprocity, justice.",
            "Loyalty":      "Group, patriotism.",
            "Authority":    "Tradition, hierarchy.",
            "Sanctity":     "Purity, disgust.",
            "Liberty":      "Autonomy, freedom.",
        }
    },
    "Language_Acquisition": {
        "Critical_Period":  "Birth to puberty. Easier acquisition. Lenneberg.",
        "Stages":           ["Cooing (2-4 months)","Babbling (6-8 months)",
                             "One-word (12 months)","Two-word (18-24 months)",
                             "Telegraphic speech (2-3 years)","Complete sentences (3-5 years)"],
        "LAD":              "Language Acquisition Device — Chomsky. Innate grammar ability.",
        "Interactionist":   "Innate capacity + environmental input + social interaction.",
        "Overextension":    "'Dog' for all animals. Children overapply words.",
        "Underextension":   "'Cup' only for favourite cup. Too narrow application.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 5 — MOTIVATION & EMOTION
# ═══════════════════════════════════════════════════

MOTIVATION_EMOTION = {
    "Theories_of_Motivation": {
        "Maslow_Hierarchy": {
            "Physiological":  "Food, water, shelter, sleep.",
            "Safety":         "Security, stability, health.",
            "Belonging":      "Love, friendship, community.",
            "Esteem":         "Achievement, recognition, respect.",
            "Self_Actualisation":"Reaching full potential.",
            "Critique":       "Not strictly hierarchical. Universality questioned across cultures.",
        },
        "Self_Determination": {
            "Autonomy":       "Need to feel volitional control over behaviour.",
            "Competence":     "Need to feel effective and capable.",
            "Relatedness":    "Need for meaningful connections with others.",
            "Intrinsic_vs_Extrinsic":"Intrinsic more durable. Over-justification effect.",
        },
        "Expectancy_Value":  "Motivation = Expectancy of success × Value of outcome.",
        "Goal_Setting":      "SMART goals. Specific, challenging goals → better performance (Locke).",
        "Flow_State":        "Csikszentmihalyi. Deep absorption when challenge matches skill. Peak performance.",
        "Drive_Reduction":   "Biological needs create drives that motivate behaviour to reduce them.",
        "Arousal_Theory":    "Yerkes-Dodson — optimal performance at moderate arousal. Inverted U.",
    },
    "Theories_of_Emotion": {
        "James_Lange":      "We feel emotion because we notice our physiological arousal.",
        "Cannon_Bard":      "Physiological arousal and emotional feeling occur simultaneously.",
        "Two_Factor":       "Schachter-Singer. Arousal + cognitive label = emotion.",
        "Appraisal":        "Emotion depends on how we evaluate/interpret a situation (Lazarus).",
        "Basic_Emotions":   "Ekman: joy, sadness, anger, fear, disgust, surprise — universal facial expressions.",
        "Plutchik_Wheel":   "8 basic emotions. Combinations and intensities form all emotions.",
        "Constructionist":  "Barrett. Emotions are constructed from core affect + concepts.",
    },
    "Emotional_Regulation": {
        "Suppression":      "Inhibit emotional expression. Reduces behaviour, not feeling. Health costs.",
        "Reappraisal":      "Reinterpret situation. Reduces both experience and expression. Healthier.",
        "Distraction":      "Shift attention away from emotional stimulus.",
        "Acceptance":       "Allow emotion without trying to change it. Mindfulness approach.",
        "Problem_Solving":  "Change the situation causing the emotion.",
        "Social_Sharing":   "Talk about emotions with others.",
    },
    "Stress": {
        "Types":            {"Eustress":"Positive stress — motivating. Performance enhancing.",
                             "Distress":"Negative stress — overwhelming. Health damaging."},
        "GAS_Selye": {
            "Alarm":        "Fight-or-flight. Adrenaline released.",
            "Resistance":   "Body adapts and copes.",
            "Exhaustion":   "Resources depleted. Illness and burnout.",
        },
        "Appraisal_Lazarus":{
            "Primary":      "Is this a threat or a challenge?",
            "Secondary":    "Can I cope with this?",
        },
        "Coping_Styles":    {"Problem_Focused":"Change the stressor.",
                             "Emotion_Focused":"Manage emotional response."},
        "Health_Effects":   "Chronic stress: immune suppression, cardiovascular disease, memory impairment.",
        "Resilience_Factors":["Social support","Sense of control","Optimism","Purpose",
                              "Exercise and sleep","Mindfulness"],
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 6 — MENTAL HEALTH LITERACY
# ═══════════════════════════════════════════════════

MENTAL_HEALTH = {
    "Common_Conditions": {
        "Depression": {
            "description":  "Persistent low mood, loss of interest, affecting daily function.",
            "symptoms":     ["Persistent sadness","Anhedonia (loss of pleasure)","Fatigue",
                             "Sleep changes","Appetite changes","Concentration difficulty",
                             "Worthlessness/guilt","Suicidal ideation"],
            "prevalence":   "~5% of adults globally. Leading cause of disability.",
            "treatments":   ["CBT","Antidepressants (SSRIs, SNRIs)","Exercise","Social support",
                             "Behavioural activation","IPT","Mindfulness-based CBT"],
        },
        "Anxiety_Disorders": {
            "GAD":          "Generalised Anxiety Disorder. Excessive worry about multiple areas.",
            "Social_Anxiety":"Intense fear of social situations and negative evaluation.",
            "Panic":        "Recurrent unexpected panic attacks. Fear of attacks.",
            "Phobias":      "Intense fear of specific objects/situations.",
            "OCD":          "Obsessions (intrusive thoughts) + compulsions (rituals to reduce anxiety).",
            "PTSD":         "Following trauma: flashbacks, avoidance, hyperarousal, negative cognitions.",
            "treatments":   ["CBT","Exposure therapy","Medication (SSRIs, benzodiazepines short-term)",
                             "EMDR (for PTSD)","Mindfulness"],
        },
        "Bipolar": {
            "I":            "Manic episodes (7+ days) + major depressive episodes.",
            "II":           "Hypomanic episodes (less severe) + major depressive episodes.",
            "Cyclothymia":  "Milder cycling between elevated and depressed moods.",
            "treatments":   ["Mood stabilisers (lithium)","Antipsychotics","Psychoeducation","CBT"],
        },
        "Schizophrenia": {
            "Positive":     "Hallucinations, delusions, disorganised thinking.",
            "Negative":     "Flat affect, alogia, avolition, anhedonia.",
            "Cognitive":    "Impaired attention, memory, executive function.",
            "treatments":   ["Antipsychotics","CBT for psychosis","Social skills training","Family therapy"],
        },
        "Eating_Disorders": {
            "Anorexia":     "Restriction, intense fear of weight gain, distorted body image.",
            "Bulimia":      "Binge-purge cycles. Often normal weight.",
            "BED":          "Binge eating without purging. Most common eating disorder.",
            "treatments":   ["CBT-E","FBT (family-based)","Medical monitoring","Nutritional rehabilitation"],
        },
        "ADHD": {
            "Inattentive":  "Difficulty focusing, organising, completing tasks.",
            "Hyperactive_Impulsive":"Restlessness, interrupting, acting without thinking.",
            "Combined":     "Both presentations.",
            "prevalence":   "~5-7% children, ~2-5% adults.",
            "treatments":   ["Stimulant medication (methylphenidate, amphetamine)",
                             "CBT","ADHD coaching","Environmental modifications"],
        },
        "Autism_Spectrum": {
            "description":  "Neurodevelopmental. Social communication differences + restricted interests.",
            "prevalence":   "~1-2% of population.",
            "note":         "Wide spectrum. Not a disorder to 'fix' — neurodiversity perspective.",
            "supports":     ["ABA (controversial)","Social skills training","Sensory accommodations",
                             "Speech therapy","Acceptance and accommodation"],
        },
    },
    "Therapies_Overview": {
        "CBT":              "Cognitive Behavioural Therapy. Thoughts→feelings→behaviour cycle. Gold standard.",
        "ACT":              "Acceptance and Commitment Therapy. Psychological flexibility, values.",
        "DBT":              "Dialectical Behaviour Therapy. Emotion regulation, distress tolerance.",
        "EMDR":             "Eye Movement Desensitisation and Reprocessing. Trauma processing.",
        "Psychodynamic":    "Explore unconscious, past relationships, patterns.",
        "Humanistic_Rogerian":"Person-centred. Empathy, unconditional positive regard, congruence.",
        "Narrative":        "Reauthor life stories. Externalise problems.",
        "Mindfulness_Based":"MBSR, MBCT. Present-moment awareness. Reduces relapse.",
        "Schema":           "Deep patterns from childhood. Identify and challenge schemas.",
        "CFT":              "Compassion Focused Therapy. Develop self-compassion.",
        "IPT":              "Interpersonal Therapy. Focus on relationships and social functioning.",
        "Systemic":         "Work with family or couple systems, not just individual.",
    },
    "Mental_Health_First_Aid": {
        "ALGEE_Action_Plan": [
            "A — Approach, assess, assist.",
            "L — Listen non-judgmentally.",
            "G — Give support and information.",
            "E — Encourage professional help.",
            "E — Encourage other supports.",
        ],
        "Supporting_Someone": [
            "Listen without judgment.",
            "Take what they say seriously.",
            "Ask directly about suicide if concerned — does not increase risk.",
            "Don't promise confidentiality if they may be at risk.",
            "Help connect to professional support.",
            "Follow up after the conversation.",
            "Take care of yourself too — vicarious trauma is real.",
        ],
        "Crisis_Resources_Note": "In a crisis: contact local emergency services or a crisis line.",
    },
    "Wellbeing_Science": {
        "PERMA_Seligman": {
            "P":  "Positive emotions.",
            "E":  "Engagement/flow.",
            "R":  "Relationships.",
            "M":  "Meaning and purpose.",
            "A":  "Accomplishment/achievement.",
        },
        "Evidence_Based_Wellbeing": [
            "Strong social connections — single biggest predictor of wellbeing.",
            "Regular physical exercise — comparable to antidepressants for mild/moderate depression.",
            "Sleep — 7-9 hours. Critical for mood, cognition, immune function.",
            "Mindfulness and meditation — structural brain changes with regular practice.",
            "Gratitude practice — writing 3 good things daily.",
            "Acts of kindness — increases giver's wellbeing as much as receiver's.",
            "Meaning and purpose — strong predictor of longevity.",
            "Growth mindset — see challenges as opportunities.",
            "Nature exposure — 2 hours/week in green spaces linked to wellbeing.",
            "Limiting social media — especially passive consumption.",
        ],
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 7 — NEUROSCIENCE BASICS
# ═══════════════════════════════════════════════════

NEUROSCIENCE = {
    "Brain_Structure": {
        "Frontal_Lobe":     "Executive function, decision-making, motor control, personality.",
        "Parietal_Lobe":    "Sensory integration, spatial awareness, number processing.",
        "Temporal_Lobe":    "Auditory processing, language (Wernicke's), memory (hippocampus).",
        "Occipital_Lobe":   "Visual processing.",
        "Cerebellum":       "Motor coordination, balance, some cognitive functions.",
        "Brainstem":        "Vital functions — breathing, heart rate, sleep-wake.",
        "Hippocampus":      "Memory consolidation. New memories. Spatial navigation.",
        "Amygdala":         "Threat detection, fear responses, emotional memories.",
        "Prefrontal_Cortex":"Highest-level executive function. Impulse control. Emotion regulation.",
        "Basal_Ganglia":    "Motor control, habit formation, reward processing.",
        "Thalamus":         "Relay station. Routes sensory information to cortex.",
        "Hypothalamus":     "Hormones, hunger, thirst, temperature regulation, circadian rhythms.",
    },
    "Neurotransmitters": {
        "Dopamine":         "Reward, motivation, movement. Deficit: Parkinson's. Excess: schizophrenia.",
        "Serotonin":        "Mood, sleep, appetite. Low levels linked to depression.",
        "Norepinephrine":   "Attention, alertness, fight-or-flight. Involved in ADHD, depression.",
        "GABA":             "Main inhibitory. Reduces anxiety. Benzodiazepines enhance GABA.",
        "Glutamate":        "Main excitatory. Learning and memory. Excess → excitotoxicity.",
        "Acetylcholine":    "Muscle activation, memory. Deficit: Alzheimer's disease.",
        "Endorphins":       "Natural pain relief and euphoria. Released by exercise, laughter.",
        "Oxytocin":         "Social bonding, trust, love. Released by touch and positive interaction.",
        "Cortisol":         "Stress hormone. Useful short-term; harmful chronically.",
    },
    "Neuroplasticity": {
        "Synaptic":         "Strengthening/weakening of synaptic connections. Learning basis.",
        "Structural":       "Physical changes in brain structure from experience.",
        "Hebbs_Rule":       "'Neurons that fire together wire together.'",
        "LTP":              "Long-term potentiation — physiological basis of memory.",
        "Neurogenesis":     "New neurons created in hippocampus throughout life. Exercise promotes.",
        "Critical_Periods": "Heightened plasticity in early development for specific skills.",
        "Recovery":         "Brain can partially reorganise after injury — basis of rehabilitation.",
    },
    "Sleep_Neuroscience": {
        "Stages": {
            "N1":           "Light sleep. Hypnic jerks.",
            "N2":           "Sleep spindles, K-complexes. Core sleep.",
            "N3":           "Deep/slow-wave sleep. Physical restoration. Memory consolidation.",
            "REM":          "Rapid Eye Movement. Dreaming. Emotional memory. Creativity.",
        },
        "Functions":        ["Memory consolidation","Synaptic pruning","Toxin clearance (glymphatic)",
                             "Hormone regulation","Immune function","Emotional regulation"],
        "Sleep_Deprivation":["Impaired cognition","Emotional dysregulation","Immune suppression",
                             "Increased accident risk","Long-term: cardiovascular, metabolic risk"],
        "Circadian_Rhythm": "24-hour internal clock. Light is main zeitgeber. Melatonin at night.",
    }
}

def run(query: str) -> str:
    import json
    q = query.lower()

    if "memory" in q:
        if "types" in q or "long" in q or "short" in q or "working" in q:
            return json.dumps(COGNITIVE_PSYCHOLOGY["Memory"], indent=2)
        if "encoding" in q or "strateg" in q or "learn" in q:
            return json.dumps(COGNITIVE_PSYCHOLOGY["Memory"]["Encoding_Strategies"], indent=2)
        if "forget" in q:
            return json.dumps(COGNITIVE_PSYCHOLOGY["Memory"]["Forgetting"], indent=2)
        return json.dumps(COGNITIVE_PSYCHOLOGY["Memory"], indent=2)

    if "bias" in q or "heuristic" in q or "cognitive bias" in q:
        return json.dumps(COGNITIVE_PSYCHOLOGY["Reasoning_and_Problem_Solving"]["Cognitive_Biases"], indent=2)

    if "gestalt" in q or "perception" in q:
        return json.dumps(COGNITIVE_PSYCHOLOGY["Perception"]["Gestalt_Principles"], indent=2)

    if "milgram" in q or "zimbardo" in q or "asch" in q or "social experiment" in q:
        return json.dumps(SOCIAL_PSYCHOLOGY["Key_Experiments"], indent=2)

    if "groupthink" in q or "group dynamic" in q:
        return json.dumps(SOCIAL_PSYCHOLOGY["Group_Dynamics"], indent=2)

    if "prejudice" in q or "stereotype" in q or "discrimination" in q:
        return json.dumps(SOCIAL_PSYCHOLOGY["Prejudice_and_Discrimination"], indent=2)

    if "piaget" in q or "cognitive stage" in q or "child develop" in q:
        return json.dumps(DEVELOPMENTAL["Piaget_Cognitive_Stages"], indent=2)

    if "erikson" in q or "psychosocial" in q:
        return json.dumps(DEVELOPMENTAL["Erikson_Psychosocial"], indent=2)

    if "attachment" in q:
        return json.dumps(DEVELOPMENTAL["Attachment_Theory"], indent=2)

    if "maslow" in q or "hierarchy of need" in q:
        return json.dumps(MOTIVATION_EMOTION["Theories_of_Motivation"]["Maslow_Hierarchy"], indent=2)

    if "motivation" in q or "self.determination" in q or "flow" in q:
        return json.dumps(MOTIVATION_EMOTION["Theories_of_Motivation"]["Self_Determination"], indent=2)

    if "stress" in q or "coping" in q:
        return json.dumps(MOTIVATION_EMOTION["Stress"], indent=2)

    if "emotion" in q or "feeling" in q:
        return json.dumps(MOTIVATION_EMOTION["Theories_of_Emotion"], indent=2)

    if "depression" in q or "anxiety" in q or "mental health" in q:
        if "depress" in q:
            return json.dumps(MENTAL_HEALTH["Common_Conditions"]["Depression"], indent=2)
        if "anxiet" in q:
            return json.dumps(MENTAL_HEALTH["Common_Conditions"]["Anxiety_Disorders"], indent=2)
        return json.dumps({k:v.get("description","") if isinstance(v,dict) else ""
                           for k,v in MENTAL_HEALTH["Common_Conditions"].items()}, indent=2)

    if "therap" in q or "cbt" in q or "treatment" in q:
        return json.dumps(MENTAL_HEALTH["Therapies_Overview"], indent=2)

    if "wellbeing" in q or "perma" in q or "flourish" in q:
        return json.dumps(MENTAL_HEALTH["Wellbeing_Science"], indent=2)

    if "neuroscience" in q or "brain" in q or "neurotransmitter" in q:
        if "neurotransmitter" in q or "dopamine" in q or "serotonin" in q:
            return json.dumps(NEUROSCIENCE["Neurotransmitters"], indent=2)
        if "plasticity" in q:
            return json.dumps(NEUROSCIENCE["Neuroplasticity"], indent=2)
        if "sleep" in q:
            return json.dumps(NEUROSCIENCE["Sleep_Neuroscience"], indent=2)
        return json.dumps(NEUROSCIENCE["Brain_Structure"], indent=2)

    if "intelligence" in q or "iq" in q:
        return json.dumps(COGNITIVE_PSYCHOLOGY["Intelligence"], indent=2)

    if "persuasion" in q or "attitude" in q or "attitude change" in q:
        return json.dumps(SOCIAL_PSYCHOLOGY["Attitude_and_Persuasion"], indent=2)

    if "moral" in q or "kohlberg" in q:
        return json.dumps(DEVELOPMENTAL["Moral_Development"]["Kohlberg"], indent=2)

    return ("Psychology knowledge ready. Try:\n"
            "  • 'memory types and encoding strategies'\n"
            "  • 'cognitive biases'\n"
            "  • 'Gestalt perception principles'\n"
            "  • 'Milgram social psychology experiments'\n"
            "  • 'groupthink dynamics'\n"
            "  • 'Piaget cognitive stages'\n"
            "  • 'Erikson psychosocial stages'\n"
            "  • 'Maslow hierarchy of needs'\n"
            "  • 'stress and coping'\n"
            "  • 'depression mental health'\n"
            "  • 'therapy types CBT'\n"
            "  • 'wellbeing PERMA'\n"
            "  • 'neurotransmitters'\n"
            "  • 'brain structure neuroscience'\n"
            "  • 'sleep neuroscience'\n"
            "  • 'intelligence IQ'")

if __name__ == "__main__":
    import json
    print("Psychology branches:", len(PSYCHOLOGY_BRANCHES))
    print("Cognitive biases:", len(COGNITIVE_PSYCHOLOGY["Reasoning_and_Problem_Solving"]["Cognitive_Biases"]))
    print("Social experiments:", len(SOCIAL_PSYCHOLOGY["Key_Experiments"]))
    print("Therapies:", len(MENTAL_HEALTH["Therapies_Overview"]))
    print("Neurotransmitters:", len(NEUROSCIENCE["Neurotransmitters"]))
