"""
skill_language_linguistics.py
──────────────────────────────
Deep language and linguistics knowledge for your AI.
Covers: Grammar, phonetics, writing systems, major world languages,
        translation concepts, NLP fundamentals, communication theory.
No external dependencies.
"""

# ═══════════════════════════════════════════════════
#  SECTION 1 — LINGUISTICS FUNDAMENTALS
# ═══════════════════════════════════════════════════

LINGUISTICS = {
    "Core_Subfields": {
        "Phonetics":        "Study of speech sounds — how they are produced and perceived.",
        "Phonology":        "Sound systems and patterns within a language.",
        "Morphology":       "Structure of words — roots, affixes, inflections.",
        "Syntax":           "Rules for combining words into sentences.",
        "Semantics":        "Meaning of words and sentences.",
        "Pragmatics":       "Language use in context — what is implied vs stated.",
        "Discourse":        "Language beyond single sentences — conversation structure.",
        "Sociolinguistics": "Language variation by social factors — dialect, register, gender.",
        "Psycholinguistics":"How language is acquired and processed in the brain.",
        "Computational":    "NLP — processing language with computers.",
        "Historical":       "How languages change and relate to each other over time.",
        "Typology":         "Classification and comparison of world languages.",
    },
    "Phonetics": {
        "IPA":              "International Phonetic Alphabet — universal notation for sounds.",
        "Consonants_by_Place":{
            "Bilabial":     "Both lips: p, b, m",
            "Labiodental":  "Lip + teeth: f, v",
            "Dental":       "Teeth: θ (thin), ð (this)",
            "Alveolar":     "Ridge behind teeth: t, d, n, s, z, l, r",
            "Palatal":      "Hard palate: j (yes), ʃ (sh), ʒ (measure)",
            "Velar":        "Soft palate: k, g, ŋ (sing)",
            "Glottal":      "Glottis: h, ʔ (glottal stop)",
        },
        "Consonants_by_Manner":{
            "Stops/Plosives":"Complete closure: p, b, t, d, k, g",
            "Fricatives":   "Turbulent airflow: f, v, s, z, h, ʃ",
            "Affricates":   "Stop + fricative: tʃ (church), dʒ (judge)",
            "Nasals":       "Nasal airflow: m, n, ŋ",
            "Liquids":      "l, r — lateral and rhotic",
            "Glides":       "w, j — semi-vowels",
        },
        "Vowels":           "Height (high/mid/low), backness (front/central/back), rounding.",
        "Prosody":          "Rhythm, stress, intonation, tone — suprasegmental features.",
        "Allophones":       "Variants of same phoneme in different contexts (English p in pit vs spit).",
    },
    "Morphology": {
        "Morpheme":         "Smallest unit of meaning. 'unbreakable' = un + break + able.",
        "Free_Morpheme":    "Can stand alone: 'book', 'run', 'happy'.",
        "Bound_Morpheme":   "Must attach to another morpheme: '-ness', 'un-', '-ed'.",
        "Inflection":       "Grammatical variation: walk → walked, cat → cats.",
        "Derivation":       "Creates new words: happy → happiness, teach → teacher.",
        "Compounding":      "Two free morphemes: blackbird, notebook, sunshine.",
        "Agglutination":    "Multiple morphemes strung together (Turkish, Finnish, Swahili).",
        "Word_Formation": {
            "Affixation":   "Prefix (un-), suffix (-ness), infix (infixes rare in English).",
            "Conversion":   "Change category without affix: 'email' noun → verb.",
            "Blending":     "brunch (breakfast+lunch), smog (smoke+fog).",
            "Clipping":     "lab (laboratory), flu (influenza), ad (advertisement).",
            "Acronym":      "NASA, UNESCO, laser (light amplification by stimulated...).",
            "Back_Formation":"editor → edit, television → televise.",
            "Borrowing":    "Piano (Italian), ballet (French), algebra (Arabic), ketchup (Chinese).",
            "Coinage":      "Brand new words: google, kleenex, xerox.",
        }
    },
    "Syntax": {
        "Phrase_Structure": {
            "NP":           "Noun Phrase: the big red dog",
            "VP":           "Verb Phrase: runs very quickly",
            "AP":           "Adjective Phrase: incredibly happy",
            "PP":           "Prepositional Phrase: in the morning",
            "CP":           "Complementiser Phrase: that she left early",
        },
        "Sentence_Types": {
            "Declarative":  "Statement: The cat sat on the mat.",
            "Interrogative":"Question: Did the cat sit on the mat?",
            "Imperative":   "Command: Sit on the mat!",
            "Exclamative":  "Exclamation: What a lovely cat!",
        },
        "Grammatical_Relations": {
            "Subject":      "Typically agent/topic of sentence.",
            "Object":       "Direct (patient of action) / Indirect (recipient).",
            "Predicate":    "What is said about the subject.",
            "Complement":   "Completes meaning of verb or adjective.",
            "Adjunct":      "Optional modifier: 'quickly' in 'She ran quickly'.",
        },
        "Universal_Tendencies":{
            "SOV_most_common":"Subject-Object-Verb (Japanese, Turkish, Latin).",
            "SVO_second":    "Subject-Verb-Object (English, Mandarin, French).",
            "VSO":           "Verb-Subject-Object (Arabic, Irish).",
            "Head_Final":    "SOV languages tend to be head-final (postpositions).",
            "Head_Initial":  "SVO/VSO tend to be head-initial (prepositions).",
        }
    },
    "Semantics": {
        "Types_of_Meaning": {
            "Denotation":   "Literal dictionary meaning.",
            "Connotation":  "Associated/emotional meaning.",
            "Sense":        "Internal meaning relation.",
            "Reference":    "What the word points to in the world.",
        },
        "Semantic_Relations": {
            "Synonymy":     "Same meaning: big/large, happy/glad.",
            "Antonymy":     "Opposite meaning: hot/cold, buy/sell.",
            "Hyponymy":     "Subset relation: dog is hyponym of animal.",
            "Meronymy":     "Part-whole: finger is meronym of hand.",
            "Polysemy":     "Multiple related meanings: 'bank' (river/financial).",
            "Homonymy":     "Same form, unrelated meanings: bat (animal/cricket).",
        },
        "Semantic_Change": {
            "Broadening":   "Meaning expands: 'dog' once meant specific breed.",
            "Narrowing":    "Meaning restricts: 'meat' once meant any food.",
            "Amelioration": "Meaning improves: 'knight' once meant servant.",
            "Pejoration":   "Meaning worsens: 'villain' once meant farm worker.",
            "Metaphor":     "Extension via analogy: 'leg' of a table.",
            "Euphemism":    "Softer replacement: 'passed away' for 'died'.",
        }
    },
    "Pragmatics": {
        "Speech_Acts":      {
            "Locutionary":  "The literal act of saying something.",
            "Illocutionary":"The intent behind the utterance (promise, question, order).",
            "Perlocutionary":"The effect on the listener.",
        },
        "Grice_Maxims":     {
            "Quantity":     "Give right amount of information — not too much or too little.",
            "Quality":      "Be truthful — don't say what you believe false.",
            "Relation":     "Be relevant.",
            "Manner":       "Be clear, brief, orderly.",
            "Implicature":  "What is implied but not said.",
        },
        "Politeness":       {
            "Positive_Face":"Desire to be liked and approved of.",
            "Negative_Face":"Desire for autonomy and freedom from imposition.",
            "FTA":          "Face-Threatening Act — requests, criticism, disagreement.",
            "Strategies":   "Bald on record, positive politeness, negative politeness, off record.",
        }
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 2 — WORLD LANGUAGES
# ═══════════════════════════════════════════════════

WORLD_LANGUAGES = {
    "Most_Spoken_Native": {
        "Mandarin_Chinese": {"speakers_M": 920, "family": "Sino-Tibetan", "script": "Chinese characters",
                              "notes": "Tonal (4 tones + neutral). Most native speakers."},
        "Spanish":          {"speakers_M": 475, "family": "Indo-European/Romance", "script": "Latin",
                              "notes": "Official in 21 countries. Second most spoken total."},
        "English":          {"speakers_M": 373, "family": "Indo-European/Germanic", "script": "Latin",
                              "notes": "Global lingua franca. Most widely spoken total (~1.5B)."},
        "Hindi":            {"speakers_M": 344, "family": "Indo-European/Indo-Aryan", "script": "Devanagari",
                              "notes": "Official language of India alongside English."},
        "Arabic":           {"speakers_M": 315, "family": "Afro-Asiatic/Semitic", "script": "Arabic (RTL)",
                              "notes": "Diglossia: formal MSA vs. many colloquial dialects."},
        "Bengali":          {"speakers_M": 234, "family": "Indo-European/Indo-Aryan", "script": "Bengali",
                              "notes": "Bangladesh and West Bengal India."},
        "Portuguese":       {"speakers_M": 232, "family": "Indo-European/Romance", "script": "Latin",
                              "notes": "Brazil + Portugal + Africa. Large diaspora."},
        "Russian":          {"speakers_M": 154, "family": "Indo-European/Slavic", "script": "Cyrillic",
                              "notes": "Widely spoken across former Soviet states."},
        "Japanese":         {"speakers_M": 125, "family": "Japonic (isolate)", "script": "Hiragana+Katakana+Kanji",
                              "notes": "Three scripts used simultaneously. Very complex writing."},
        "Swahili":          {"speakers_M": 100, "family": "Niger-Congo/Bantu", "script": "Latin",
                              "notes": "Lingua franca of East Africa. Simple phonology."},
        "French":           {"speakers_M": 80,  "family": "Indo-European/Romance", "script": "Latin",
                              "notes": "Spoken on all continents. Official in 29 countries."},
        "German":           {"speakers_M": 76,  "family": "Indo-European/Germanic", "script": "Latin",
                              "notes": "Compound words, grammatical gender, case system."},
    },
    "Language_Families": {
        "Indo_European":    "Largest family. ~3B speakers. Includes English, Spanish, Hindi, Russian, Persian.",
        "Sino_Tibetan":     "Second largest. Chinese languages, Tibetan, Burmese.",
        "Afro_Asiatic":     "Arabic, Hebrew, Amharic, Hausa, Berber.",
        "Austronesian":     "Malay, Tagalog, Hawaiian, Maori, hundreds of Pacific languages.",
        "Niger_Congo":      "Largest by number of languages. Swahili, Yoruba, Zulu, Igbo.",
        "Dravidian":        "South India: Tamil, Telugu, Kannada, Malayalam.",
        "Turkic":           "Turkish, Uzbek, Kazakh, Uyghur.",
        "Japonic":          "Japanese (and Ryukyuan languages).",
        "Koreanic":         "Korean (widely considered a language isolate or small family).",
        "Language_Isolates":"No known relatives: Basque (Europe), Zuni (Native American).",
    },
    "Writing_Systems": {
        "Alphabets":        "Letters represent consonants and vowels. Latin, Cyrillic, Greek, Armenian.",
        "Abjads":           "Letters for consonants only. Vowels implied or optional. Arabic, Hebrew.",
        "Abugidas":         "Consonant-vowel units with vowel modification. Devanagari, Ethiopic, Thai.",
        "Syllabaries":      "Each symbol = syllable. Japanese kana (hiragana/katakana). Cherokee.",
        "Logographic":      "Each symbol = morpheme or word. Chinese characters (hanzi/kanji).",
        "Featural":         "Letters reflect articulatory features. Korean Hangul.",
        "Direction":        {
            "LTR":"Latin, Cyrillic, Greek, Devanagari, most of the world.",
            "RTL":"Arabic, Hebrew, Persian, Urdu.",
            "Top_to_Bottom":"Traditional Chinese/Japanese/Korean.",
            "Boustrophedon":"Alternating direction — ancient Greek inscriptions.",
        },
        "Oldest_Scripts":   {
            "Sumerian_Cuneiform":"c.3400 BCE. Mesopotamia. Oldest writing.",
            "Egyptian_Hieroglyphs":"c.3200 BCE.",
            "Indus_Script":"c.2600 BCE. Undeciphered.",
            "Chinese":"c.1200 BCE (oracle bones). Continuous tradition to today.",
            "Phoenician":"c.1050 BCE. Ancestor of most alphabets.",
        }
    },
    "Language_Features_Typology": {
        "Tonal_Languages":  "Tone changes meaning. Mandarin, Cantonese, Vietnamese, Yoruba, Thai.",
        "Morphological_Types":{
            "Analytic":     "Little inflection. Word order crucial. Mandarin, Vietnamese, English.",
            "Synthetic":    "Moderate inflection. Russian, Latin, German.",
            "Agglutinative":"Many suffixes/prefixes stacking. Turkish, Finnish, Swahili, Japanese.",
            "Polysynthetic":"Entire sentences as one word. Inuit, many indigenous American languages.",
        },
        "Grammatical_Gender":{
            "None":         "English, Turkish, Finnish, Hungarian, Mandarin.",
            "Two":          "French (m/f), Spanish (m/f), German-style simplification.",
            "Three":        "German (m/f/n), Russian, Latin, Greek.",
            "Many":         "Swahili has 15+ noun classes. Fula (West Africa) has 20+.",
        },
        "Case_Systems":     {
            "English":      "Remnants: I/me/my, he/him/his.",
            "German":       "4 cases: nominative, accusative, dative, genitive.",
            "Russian":      "6 cases.",
            "Finnish":      "15 cases (mostly postpositional meanings).",
            "Hungarian":    "18 cases.",
            "Latin":        "6 cases (+ locative in some words).",
        }
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 3 — NLP FUNDAMENTALS
# ═══════════════════════════════════════════════════

NLP_FUNDAMENTALS = {
    "Core_Tasks": {
        "Tokenisation":       "Split text into words, subwords, or characters.",
        "POS_Tagging":        "Label each token: noun, verb, adjective, etc.",
        "Named_Entity":       "Identify names, places, organisations, dates.",
        "Parsing":            "Determine sentence structure (constituency or dependency).",
        "Coreference":        "Resolve which words refer to same entity ('he' = 'John').",
        "Sentiment_Analysis": "Classify text as positive, negative, neutral.",
        "Text_Classification":"Assign category to document (topic, spam, intent).",
        "Machine_Translation":"Translate between languages.",
        "Summarisation":      "Extractive (pull key sentences) or abstractive (generate new).",
        "Question_Answering": "Extract or generate answer to natural language question.",
        "Text_Generation":    "Generate coherent text given a prompt.",
        "Information_Extraction":"Pull structured data from unstructured text.",
        "Semantic_Similarity":"Measure how similar two texts are in meaning.",
        "Dialogue_Systems":   "Manage multi-turn conversation.",
    },
    "Text_Preprocessing": {
        "Lowercasing":        "Reduces vocabulary size.",
        "Punctuation_Removal":"Removes noise (careful — may lose meaning).",
        "Stop_Word_Removal":  "Remove common words (the, is, at). Careful with negation.",
        "Stemming":           "Crude suffix removal: running → run. Porter Stemmer.",
        "Lemmatisation":      "Return dictionary form: better → good. More accurate than stemming.",
        "Normalisation":      "Standardise: u → you, 2moro → tomorrow.",
        "Spell_Correction":   "Edit distance, language model probabilities.",
        "Sentence_Splitting": "Boundary detection — tricky with abbreviations.",
    },
    "Text_Representations": {
        "Bag_of_Words":       "Count of each word. Loses order.",
        "TF_IDF":             "Term frequency × inverse document frequency. Downweights common words.",
        "One_Hot":            "Binary vector per word. High dimensional, sparse.",
        "Word2Vec":           "Dense embeddings. Similar words → close vectors. Skip-gram, CBOW.",
        "GloVe":              "Global vectors — uses co-occurrence matrix.",
        "FastText":           "Subword embeddings — handles OOV words.",
        "BERT_Embeddings":    "Contextual — same word has different vectors in different contexts.",
        "Sentence_Transformers":"Encode whole sentences as dense vectors for semantic similarity.",
    },
    "Classical_NLP_Models": {
        "Naive_Bayes":        "Fast text classification. Good baseline.",
        "SVM":                "Strong for text classification with TF-IDF features.",
        "HMM":                "Hidden Markov Model — sequence labelling (POS tagging).",
        "CRF":                "Conditional Random Fields — better than HMM for NER.",
        "MaxEnt":             "Logistic regression for NLP. Flexible feature engineering.",
        "N_gram_LM":          "Language model using N previous words. Smoothing needed.",
    },
    "Deep_NLP_Models": {
        "RNN":                "Recurrent — processes sequence left to right. Vanishing gradient.",
        "LSTM":               "Long Short-Term Memory — solves vanishing gradient.",
        "GRU":                "Gated Recurrent Unit — lighter than LSTM.",
        "Seq2Seq":            "Encoder-decoder for translation and summarisation.",
        "Attention":          "Mechanism to focus on relevant parts of input.",
        "Transformer":        "Self-attention over full sequence. Parallelisable. Vaswani 2017.",
        "BERT":               "Bidirectional Encoder Representations. Pre-trained on MLM + NSP.",
        "GPT":                "Generative Pre-trained Transformer. Causal (left-to-right) language model.",
        "T5":                 "Text-To-Text Transfer Transformer. Every NLP task as text-to-text.",
        "LLM":                "Large Language Models (GPT-4, Claude, Llama). Emergent capabilities.",
    },
    "Evaluation_Metrics": {
        "BLEU":               "Machine translation. N-gram overlap with reference.",
        "ROUGE":              "Summarisation. Recall-oriented overlap.",
        "Perplexity":         "Language model quality. Lower = better.",
        "F1":                 "NER, relation extraction.",
        "Accuracy":           "Text classification.",
        "BERTScore":          "Semantic similarity using BERT embeddings.",
        "METEOR":             "Translation. Better than BLEU for shorter texts.",
    },
    "Transformer_Architecture": {
        "Input_Embeddings":   "Token + positional embeddings.",
        "Self_Attention":     "Each token attends to all others. Q, K, V matrices.",
        "Multi_Head":         "Multiple attention heads capture different relationships.",
        "Feed_Forward":       "Position-wise MLP after attention.",
        "Layer_Norm":         "Normalise activations for stable training.",
        "Residual":           "Skip connections — enables very deep networks.",
        "Attention_Formula":  "Attention(Q,K,V) = softmax(QKᵀ/√d_k)V",
        "Context_Window":     "Maximum tokens the model can attend to simultaneously.",
        "Positional_Encoding":"Sine/cosine or learned — injects position information.",
        "Tokenisation_Types": {"BPE":"Byte-Pair Encoding — most LLMs.",
                               "WordPiece":"BERT.",
                               "SentencePiece":"Language-independent subword.",
                               "Character":"Char-level. Large sequences."},
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 4 — COMMUNICATION THEORY
# ═══════════════════════════════════════════════════

COMMUNICATION_THEORY = {
    "Shannon_Weaver_Model": {
        "Source":       "Creates the message.",
        "Encoder":      "Converts message to signal.",
        "Channel":      "Medium of transmission.",
        "Decoder":      "Converts signal back to message.",
        "Receiver":     "Destination.",
        "Noise":        "Any interference that distorts the signal.",
        "Note":         "Original 1948 model — mathematical, not social.",
    },
    "Communication_Barriers": {
        "Physical":     "Distance, noise, poor signal.",
        "Linguistic":   "Different language, jargon, ambiguity.",
        "Cultural":     "Different assumptions, norms, values.",
        "Psychological":"Emotions, prejudice, stress, selective perception.",
        "Semantic":     "Different interpretations of the same words.",
        "Organisational":"Hierarchies, gatekeeping, information overload.",
    },
    "Nonverbal_Communication": {
        "Kinesics":     "Body movement — gestures, posture, facial expression.",
        "Proxemics":    "Use of space — intimate/personal/social/public zones.",
        "Haptics":      "Touch — handshakes, hugs, pats.",
        "Chronemics":   "Use of time — punctuality, wait times.",
        "Paralanguage": "Tone, pitch, volume, pace — how something is said.",
        "Appearance":   "Clothing, grooming — communicates identity and status.",
        "Oculesics":    "Eye contact — attention, dominance, attraction.",
    },
    "Persuasion_and_Rhetoric": {
        "Aristotle_Means": {
            "Ethos":    "Credibility and character of speaker.",
            "Pathos":   "Emotional appeal.",
            "Logos":    "Logical argument and evidence.",
        },
        "Cialdini_Principles": {
            "Reciprocity":   "Give first to receive.",
            "Commitment":    "People honour prior commitments.",
            "Social_Proof":  "Others are doing it.",
            "Authority":     "Experts and credentials.",
            "Liking":        "People say yes to those they like.",
            "Scarcity":      "Limited availability increases desire.",
            "Unity":         "Shared identity and belonging.",
        },
        "Framing_Effects":  "How information is presented changes decisions. Gain vs loss framing.",
        "Cognitive_Biases_Communication": {
            "Confirmation":  "Seek information confirming existing beliefs.",
            "Anchoring":     "First piece of information anchors subsequent judgments.",
            "Availability":  "Easily recalled events judged as more likely.",
            "Bandwagon":     "Follow the crowd.",
            "Halo_Effect":   "One positive trait colours all judgments.",
        }
    },
    "Intercultural_Communication": {
        "Hofstede_Dimensions": {
            "Power_Distance":       "Acceptance of unequal power distribution.",
            "Individualism":        "Individual vs collective orientation.",
            "Masculinity":          "Assertive/competitive vs nurturing cultures.",
            "Uncertainty_Avoidance":"Tolerance for ambiguity.",
            "Long_Term_Orientation":"Future vs present/past focus.",
            "Indulgence":           "Gratification of desires vs restraint.",
        },
        "High_vs_Low_Context": {
            "High_Context": "Much communicated implicitly. Japan, China, Arab, Latin. Context crucial.",
            "Low_Context":  "Explicit, direct communication. USA, Germany, Scandinavia.",
        },
        "Communication_Styles": {
            "Direct":       "Germany, Netherlands, Israel — say exactly what you mean.",
            "Indirect":     "Japan, China, Thailand — meaning implied, face saving.",
            "Formal":       "Japan, Germany, France — titles and hierarchy.",
            "Informal":     "USA, Australia, Scandinavia — first names, casual.",
        }
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 5 — ENGLISH GRAMMAR REFERENCE
# ═══════════════════════════════════════════════════

ENGLISH_GRAMMAR = {
    "Parts_of_Speech": {
        "Noun":         "Person, place, thing, idea. Types: proper, common, abstract, collective.",
        "Pronoun":      "Replaces noun. I, you, he, she, it, we, they, who, which.",
        "Verb":         "Action or state. Types: action, linking, auxiliary, modal.",
        "Adjective":    "Modifies noun. Comparison: big, bigger, biggest.",
        "Adverb":       "Modifies verb/adjective/adverb. Often -ly. Degree, manner, time, place.",
        "Preposition":  "Shows relationship. in, on, at, by, for, with, to, from, through.",
        "Conjunction":  "Joins words/clauses. Coordinating (FANBOYS), subordinating, correlative.",
        "Interjection": "Expresses emotion. Oh! Wow! Ouch!",
        "Article":      "Determiner. a/an (indefinite), the (definite).",
    },
    "Verb_Tenses": {
        "Simple":       {"Present":"I walk","Past":"I walked","Future":"I will walk"},
        "Continuous":   {"Present":"I am walking","Past":"I was walking","Future":"I will be walking"},
        "Perfect":      {"Present":"I have walked","Past":"I had walked","Future":"I will have walked"},
        "Perfect_Cont": {"Present":"I have been walking","Past":"I had been walking","Future":"I will have been walking"},
    },
    "Common_Errors": {
        "Its_vs_Its":    "'Its' = possessive. 'It's' = it is/it has.",
        "Their_There_They're":"'Their' = possessive. 'There' = place. 'They're' = they are.",
        "Your_Youre":    "'Your' = possessive. 'You're' = you are.",
        "Affect_Effect": "'Affect' = verb (to influence). 'Effect' = noun (result).",
        "Fewer_Less":    "Fewer = countable (fewer people). Less = uncountable (less water).",
        "Lie_Lay":       "'Lie' = recline (intransitive). 'Lay' = put down (transitive, needs object).",
        "Who_Whom":      "'Who' = subject. 'Whom' = object. (He/she → who. Him/her → whom.)",
        "Dangling_Modifier":"Modifier must clearly attach to a word: 'Running down the street, the tree was hit.' (tree didn't run).",
        "Run_on_Sentence":"Two independent clauses joined without proper punctuation.",
        "Comma_Splice":  "Two independent clauses joined by only a comma.",
        "Subject_Verb":  "Subject and verb must agree in number.",
        "Double_Negative":"'I don't know nothing' = non-standard. Use 'I don't know anything.'",
    },
    "Punctuation_Guide": {
        "Period":        "End of declarative sentence. Abbreviations.",
        "Comma":         "List, compound sentence, introductory clause, non-restrictive clause.",
        "Semicolon":     "Join related independent clauses. Also separates complex list items.",
        "Colon":         "Introduces list, explanation, or quotation.",
        "Apostrophe":    "Possession (cat's) or contraction (can't).",
        "Quotation":     "Direct speech and titles of short works.",
        "Hyphen":        "Compound words and modifiers (well-known), prefixes.",
        "Em_Dash":       "Strong interruption or emphasis — like this.",
        "En_Dash":       "Ranges: 2020–2024, connections: London–Paris.",
        "Ellipsis":      "Omission or trailing off: 'He said...'",
        "Brackets":      "[] clarification within quotation. () parenthetical. {} code/sets.",
    },
    "Figures_of_Speech": {
        "Metaphor":      "Direct comparison: 'Life is a journey.'",
        "Simile":        "Comparison with 'like' or 'as': 'Fast as lightning.'",
        "Personification":"Giving human qualities to non-human: 'The wind whispered.'",
        "Hyperbole":     "Extreme exaggeration: 'I've told you a million times.'",
        "Irony":         "Saying opposite of what is meant.",
        "Oxymoron":      "Contradictory terms: 'deafening silence', 'bitter sweet'.",
        "Alliteration":  "Repeated initial consonant: 'Peter Piper picked...'",
        "Onomatopoeia":  "Sound words: buzz, crack, murmur.",
        "Euphemism":     "Mild word for harsh reality: 'passed away'.",
        "Antithesis":    "Contrasting ideas in parallel: 'Ask not what your country can do for you...'",
        "Chiasmus":      "Reversed grammatical structure: 'Ask not what your country can do for you, ask what you can do for your country.'",
        "Anaphora":      "Repetition at start: 'We shall fight... we shall fight...'",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 6 — TRANSLATION & INTERPRETATION
# ═══════════════════════════════════════════════════

TRANSLATION_CONCEPTS = {
    "Translation_Types": {
        "Literal":          "Word-for-word. Preserves form. Often unnatural.",
        "Semantic":         "Preserves meaning. More natural.",
        "Communicative":    "Focus on equivalent effect in target culture.",
        "Pragmatic":        "Adapted for specific audience or purpose.",
        "Transcreation":    "Creative recreation for marketing/advertising.",
        "Localisation":     "Full cultural adaptation — dates, currency, idioms, images.",
        "Gloss":            "Interlinear translation showing structure.",
        "Back_Translation": "Translate to target then back to check accuracy.",
    },
    "Challenges": {
        "Untranslatables":  "Words with no equivalent: Schadenfreude (DE), Saudade (PT), Wabi-sabi (JP).",
        "Idiomatic":        "'It's raining cats and dogs' — must convey meaning not words.",
        "Cultural_References":"Humour, allusions, proverbs often require explanation or replacement.",
        "Register":         "Formal/informal — many languages have grammatical distinctions (vous/tu).",
        "Ambiguity":        "Some sentences genuinely ambiguous — translator must choose.",
        "Technical":        "Domain expertise required for legal, medical, scientific translation.",
        "Poetry":           "Sound, rhythm, rhyme, meaning — often impossible to fully preserve.",
    },
    "Machine_Translation_History": {
        "1950s_RBMT":       "Rule-Based Machine Translation. Linguistic rules and dictionaries.",
        "1990s_SMT":        "Statistical MT. Learn from parallel corpora (Rosetta Stone approach).",
        "2014_NMT":         "Neural MT. Seq2seq + attention. Google Neural MT.",
        "2017_Transformer": "Transformer architecture revolutionises MT quality.",
        "Current":          "LLM-based translation — GPT, Claude, etc. Near human quality for common pairs.",
    },
    "Interpretation_Types": {
        "Simultaneous":     "Real-time — interpreter speaks as speaker speaks (UN, conferences).",
        "Consecutive":      "Speaker pauses, interpreter renders — legal, medical settings.",
        "Whispered":        "Simultaneous whispered into listener's ear.",
        "Liaison":          "Community interpreting — back and forth conversation.",
        "Sign_Language":    "Between spoken and signed language.",
        "Remote":           "Video/phone interpreting.",
    }
}

def run(query: str) -> str:
    import json
    q = query.lower()

    if "phonet" in q or "consonant" in q or "vowel" in q or "ipa" in q:
        if "consonant" in q:
            return json.dumps(LINGUISTICS["Phonetics"]["Consonants_by_Place"], indent=2)
        return json.dumps(LINGUISTICS["Phonetics"], indent=2)

    if "morpholog" in q or "morpheme" in q or "word formation" in q:
        return json.dumps(LINGUISTICS["Morphology"]["Word_Formation"], indent=2)

    if "syntax" in q or "grammar" in q and "universal" in q:
        return json.dumps(LINGUISTICS["Syntax"]["Universal_Tendencies"], indent=2)

    if "semantic" in q or "meaning" in q:
        return json.dumps(LINGUISTICS["Semantics"]["Semantic_Relations"], indent=2)

    if "pragmatic" in q or "grice" in q or "speech act" in q:
        return json.dumps(LINGUISTICS["Pragmatics"]["Grice_Maxims"], indent=2)

    if "most spoken" in q or "language" in q and ("common" in q or "popular" in q):
        return "\n".join(f"  {k}: {v['speakers_M']}M native speakers — {v['notes']}"
                         for k, v in WORLD_LANGUAGES["Most_Spoken_Native"].items())

    if "language famil" in q:
        return json.dumps(WORLD_LANGUAGES["Language_Families"], indent=2)

    if "writing system" in q or "script" in q or "alphabet" in q:
        return json.dumps(WORLD_LANGUAGES["Writing_Systems"], indent=2)

    if "nlp" in q or "natural language" in q or "tokenis" in q:
        if "task" in q:
            return json.dumps(NLP_FUNDAMENTALS["Core_Tasks"], indent=2)
        if "model" in q or "bert" in q or "transformer" in q:
            return json.dumps(NLP_FUNDAMENTALS["Deep_NLP_Models"], indent=2)
        if "preprocess" in q:
            return json.dumps(NLP_FUNDAMENTALS["Text_Preprocessing"], indent=2)
        return json.dumps(NLP_FUNDAMENTALS["Transformer_Architecture"], indent=2)

    if "communication" in q or "hofstede" in q or "high context" in q:
        if "hofstede" in q:
            return json.dumps(COMMUNICATION_THEORY["Intercultural_Communication"]["Hofstede_Dimensions"], indent=2)
        if "barrier" in q:
            return json.dumps(COMMUNICATION_THEORY["Communication_Barriers"], indent=2)
        if "persuasion" in q or "cialdini" in q or "rhetoric" in q:
            return json.dumps(COMMUNICATION_THEORY["Persuasion_and_Rhetoric"]["Cialdini_Principles"], indent=2)
        return json.dumps(COMMUNICATION_THEORY["Intercultural_Communication"]["High_vs_Low_Context"], indent=2)

    if "grammar" in q or "part of speech" in q or "tense" in q:
        if "tense" in q:
            return json.dumps(ENGLISH_GRAMMAR["Verb_Tenses"], indent=2)
        if "error" in q or "mistake" in q or "common" in q:
            return json.dumps(ENGLISH_GRAMMAR["Common_Errors"], indent=2)
        if "punctuation" in q:
            return json.dumps(ENGLISH_GRAMMAR["Punctuation_Guide"], indent=2)
        if "figure" in q or "metaphor" in q or "simile" in q:
            return json.dumps(ENGLISH_GRAMMAR["Figures_of_Speech"], indent=2)
        return json.dumps(ENGLISH_GRAMMAR["Parts_of_Speech"], indent=2)

    if "translat" in q or "interpret" in q:
        if "machine" in q or "mt" in q:
            return json.dumps(TRANSLATION_CONCEPTS["Machine_Translation_History"], indent=2)
        if "challenge" in q or "difficult" in q:
            return json.dumps(TRANSLATION_CONCEPTS["Challenges"], indent=2)
        return json.dumps(TRANSLATION_CONCEPTS["Translation_Types"], indent=2)

    return ("Language & linguistics skill ready. Try:\n"
            "  • 'consonant phonetics'\n"
            "  • 'word formation morphology'\n"
            "  • 'Grice maxims pragmatics'\n"
            "  • 'most spoken languages'\n"
            "  • 'language families'\n"
            "  • 'writing systems scripts'\n"
            "  • 'NLP tasks'\n"
            "  • 'transformer NLP model'\n"
            "  • 'Hofstede dimensions'\n"
            "  • 'high context communication'\n"
            "  • 'English verb tenses'\n"
            "  • 'common grammar errors'\n"
            "  • 'figures of speech'\n"
            "  • 'machine translation history'")

if __name__ == "__main__":
    import json
    print("Language families:", len(WORLD_LANGUAGES["Language_Families"]))
    print("NLP tasks:", len(NLP_FUNDAMENTALS["Core_Tasks"]))
    print("Common grammar errors:", len(ENGLISH_GRAMMAR["Common_Errors"]))
    print("Logic fallacies in comm:", len(COMMUNICATION_THEORY["Persuasion_and_Rhetoric"]["Cialdini_Principles"]))
