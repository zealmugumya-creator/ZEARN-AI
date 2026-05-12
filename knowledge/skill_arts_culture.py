"""
skill_arts_culture.py
──────────────────────
Deep arts and culture knowledge for your AI.
Covers: Music theory, art history, literature,
        film, architecture, theatre, photography.
No external dependencies.
"""

# ═══════════════════════════════════════════════════
#  SECTION 1 — MUSIC THEORY
# ═══════════════════════════════════════════════════

MUSIC_THEORY = {
    "Notes_and_Scales": {
        "Chromatic_Scale":  "12 semitones: C C# D D# E F F# G G# A A# B",
        "Major_Scale":      "Whole-Whole-Half-Whole-Whole-Whole-Half (W W H W W W H)",
        "Minor_Natural":    "W H W W H W W",
        "Minor_Harmonic":   "W H W W H A H  (A = augmented 2nd)",
        "Pentatonic_Major": "5-note scale: W W WH W WH — used in folk, blues, rock",
        "Pentatonic_Minor": "WH W W WH W — blues, rock, jazz",
        "Blues_Scale":      "Pentatonic minor + flat 5 (tritone/blue note)",
        "Modes": {
            "Ionian":       "Major scale. Happy, bright.",
            "Dorian":       "Minor with raised 6th. Jazz, modal rock.",
            "Phrygian":     "Minor with flat 2nd. Spanish, flamenco.",
            "Lydian":       "Major with raised 4th. Dreamy, ethereal.",
            "Mixolydian":   "Major with flat 7th. Rock, blues, folk.",
            "Aeolian":      "Natural minor. Dark, melancholic.",
            "Locrian":      "Diminished. Dissonant, unstable.",
        }
    },
    "Intervals": {
        "Unison":       "0 semitones",
        "Minor_2nd":    "1 semitone — dissonant, tense",
        "Major_2nd":    "2 semitones",
        "Minor_3rd":    "3 semitones — minor chord quality",
        "Major_3rd":    "4 semitones — major chord quality",
        "Perfect_4th":  "5 semitones",
        "Tritone":      "6 semitones — most dissonant. 'Devil's interval'",
        "Perfect_5th":  "7 semitones — most consonant after octave",
        "Minor_6th":    "8 semitones",
        "Major_6th":    "9 semitones",
        "Minor_7th":    "10 semitones — dominant 7th feel",
        "Major_7th":    "11 semitones — jazzy, tense leading tone",
        "Octave":       "12 semitones — same note, double frequency",
    },
    "Chords": {
        "Triads": {
            "Major":        "Root + Major 3rd + Perfect 5th. Happy.",
            "Minor":        "Root + Minor 3rd + Perfect 5th. Sad.",
            "Diminished":   "Root + Minor 3rd + Diminished 5th. Tense.",
            "Augmented":    "Root + Major 3rd + Augmented 5th. Unsettling.",
        },
        "Seventh_Chords": {
            "Major_7th":    "Major triad + Major 7th. Dreamy.",
            "Dominant_7th": "Major triad + Minor 7th. Tension wanting resolution.",
            "Minor_7th":    "Minor triad + Minor 7th. Smooth, jazzy.",
            "Half_Dim":     "Diminished triad + Minor 7th. Jazz ii chord.",
            "Fully_Dim":    "Diminished triad + Diminished 7th. Maximum tension.",
        },
        "Chord_Progressions": {
            "I_IV_V":       "Foundation of blues, folk, rock. C-F-G in C major.",
            "I_V_vi_IV":    "Most popular pop progression. C-G-Am-F.",
            "ii_V_I":       "Core jazz progression. Dm7-G7-Cmaj7 in C.",
            "I_vi_IV_V":    "50s doo-wop. C-Am-F-G.",
            "Pachelbels_Canon":"I-V-vi-iii-IV-I-IV-V. D-A-Bm-F#m-G-D-G-A.",
            "12_Bar_Blues":  "I-I-I-I / IV-IV-I-I / V-IV-I-V",
        }
    },
    "Rhythm_and_Meter": {
        "Time_Signatures": {
            "4/4":  "Common time. 4 quarter note beats. Most popular.",
            "3/4":  "Waltz time. 3 beats. Dance feel.",
            "6/8":  "Compound duple. Two groups of 3 eighth notes. Swung feel.",
            "5/4":  "Unusual. 'Take Five' (Dave Brubeck). Mission Impossible.",
            "7/8":  "Balkan rhythms. Uneven feel.",
            "2/2":  "Cut time. Fast march. 2 half note beats.",
        },
        "Note_Values": {
            "Whole":        "4 beats in 4/4",
            "Half":         "2 beats",
            "Quarter":      "1 beat — basic pulse",
            "Eighth":       "1/2 beat",
            "Sixteenth":    "1/4 beat",
            "Triplet":      "3 notes in the space of 2 — adds swing",
        },
        "Tempo_Markings": {
            "Grave":        "< 40 BPM. Very slow, solemn.",
            "Largo":        "40-60 BPM. Broad, slow.",
            "Andante":      "76-108 BPM. Walking pace.",
            "Moderato":     "108-120 BPM. Moderate.",
            "Allegro":      "120-168 BPM. Fast, lively.",
            "Presto":       "168-200 BPM. Very fast.",
            "Prestissimo":  "> 200 BPM. Extremely fast.",
        }
    },
    "Music_Genres_History": {
        "Classical_Periods": {
            "Baroque":      "1600-1750. Bach, Handel, Vivaldi. Ornate, polyphonic.",
            "Classical":    "1750-1820. Mozart, Haydn, early Beethoven. Clear, balanced.",
            "Romantic":     "1820-1900. Beethoven, Chopin, Brahms, Wagner. Emotional, expressive.",
            "Modern":       "1900-1945. Stravinsky, Schoenberg, Bartok. Experimental, atonal.",
            "Contemporary": "1945-present. Minimalism, serialism, electronic.",
        },
        "Popular_Genres": {
            "Blues":        "1910s Mississippi Delta. 12-bar, call-response. Foundation of modern music.",
            "Jazz":         "1920s New Orleans. Improvisation, syncopation, swing.",
            "Rock_n_Roll":  "1950s. Chuck Berry, Elvis. Blues + country + gospel.",
            "Rock":         "1960s+. Electric guitar, backbeat. Beatles, Stones, Zeppelin.",
            "Soul_RnB":     "1960s. Gospel + blues. Motown, Aretha Franklin.",
            "Hip_Hop":      "1970s Bronx. Sampling, rapping, breakbeats, DJing.",
            "Electronic":   "1970s-80s. Synthesisers, drum machines. Techno, house, ambient.",
            "Reggae":       "Jamaica 1960s. Offbeat rhythm. Bob Marley.",
        }
    },
    "Music_Notation": {
        "Staff":        "5 lines and 4 spaces. Treble and bass clef.",
        "Treble_Clef":  "Lines: E G B D F. Spaces: F A C E.",
        "Bass_Clef":    "Lines: G B D F A. Spaces: A C E G.",
        "Key_Signatures":{"C_Major":"No sharps/flats","G_Major":"1 sharp (F#)",
                          "D_Major":"2 sharps","F_Major":"1 flat (Bb)","Bb_Major":"2 flats"},
        "Dynamics":     {"pp":"Pianissimo — very soft","p":"Piano — soft","mp":"Mezzo-piano",
                         "mf":"Mezzo-forte","f":"Forte — loud","ff":"Fortissimo — very loud",
                         "cresc":"Crescendo — getting louder","dim":"Diminuendo — getting softer"},
        "Articulations":{"Staccato":"Short, detached","Legato":"Smooth, connected",
                         "Accent":">  Strong emphasis","Tenuto":"Hold full value","Fermata":"Hold longer"},
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 2 — ART HISTORY
# ═══════════════════════════════════════════════════

ART_HISTORY = {
    "Western_Art_Movements": {
        "Ancient_Greek":    "Idealism, proportion. Elgin Marbles, Venus de Milo.",
        "Medieval":         "Religious themes, flat figures. Byzantine mosaics, illuminated manuscripts.",
        "Renaissance":      "1400-1600. Perspective, naturalism, humanism. Leonardo, Michelangelo, Raphael.",
        "Baroque":          "1600-1750. Drama, movement, contrast. Caravaggio, Rembrandt, Rubens, Vermeer.",
        "Rococo":           "1720-1780. Light, ornate, playful. Watteau, Fragonard.",
        "Neoclassicism":    "1760-1850. Greek/Roman ideals. David, Ingres.",
        "Romanticism":      "1800-1850. Emotion, nature, imagination. Delacroix, Turner, Caspar Friedrich.",
        "Realism":          "1840-1880. Everyday life, working class. Courbet, Millet, Daumier.",
        "Impressionism":    "1860-1880. Light, colour, moments. Monet, Renoir, Degas, Pissarro.",
        "Post_Impressionism":"1880-1910. Individual expression. Van Gogh, Gauguin, Cézanne, Seurat.",
        "Expressionism":    "1905-1925. Emotional distortion. Munch, Kirchner, Kandinsky.",
        "Cubism":           "1907-1920. Multiple perspectives simultaneously. Picasso, Braque.",
        "Surrealism":       "1920s. Dreamlike, subconscious. Dalí, Magritte, Ernst, Kahlo.",
        "Abstract_Expressionism":"1940s NY. Gesture and emotion. Pollock, de Kooning, Rothko.",
        "Pop_Art":          "1950-60s. Mass culture, advertising. Warhol, Lichtenstein, Hockney.",
        "Minimalism":       "1960s. Extreme simplicity. Judd, Andre, Flavin.",
        "Conceptual":       "1960s+. Idea over object. Duchamp's legacy. Damien Hirst, Koons.",
        "Street_Art":       "1970s+. Public space. Banksy, Basquiat, Shepard Fairey.",
    },
    "Art_Elements": {
        "Line":         "Direction, movement, emotion. Horizontal=calm, diagonal=tension.",
        "Shape":        "2D enclosed area. Geometric or organic.",
        "Form":         "3D or illusion of 3D.",
        "Space":        "Positive (objects) and negative (background). Depth illusion.",
        "Colour": {
            "Primary":  "Red, yellow, blue (traditional) / Red, green, blue (light)",
            "Secondary":"Orange, green, violet",
            "Tertiary": "Mix of primary and secondary",
            "Warm":     "Reds, oranges, yellows — advance visually, energetic",
            "Cool":     "Blues, greens, purples — recede, calming",
            "Complementary":"Opposite on colour wheel — maximum contrast",
            "Analogous":"Adjacent on wheel — harmonious",
        },
        "Value":        "Lightness to darkness. Chiaroscuro: contrast technique.",
        "Texture":      "Surface quality — actual or implied.",
        "Pattern":      "Repetition of elements.",
    },
    "Art_Principles": {
        "Balance":      "Symmetrical, asymmetrical, or radial.",
        "Contrast":     "Difference creates visual interest and emphasis.",
        "Emphasis":     "Focal point — where eye goes first.",
        "Movement":     "Visual path through artwork.",
        "Pattern":      "Repetition creates rhythm and unity.",
        "Proportion":   "Size relationships between elements.",
        "Rhythm":       "Visual tempo through repetition.",
        "Unity":        "All elements work together as a whole.",
        "Variety":      "Differences keep interest alive.",
    },
    "Famous_Works": {
        "Mona_Lisa":        "Leonardo da Vinci, c.1503-1519. Sfumato technique. Louvre, Paris.",
        "Starry_Night":     "Van Gogh, 1889. Swirling night sky. MOMA, New York.",
        "The_Persistence_of_Memory":"Dalí, 1931. Melting clocks. MOMA.",
        "Girl_with_Pearl_Earring":"Vermeer, c.1665. 'Mona Lisa of the North'. Mauritshuis, The Hague.",
        "The_Scream":       "Munch, 1893. Existential anxiety. National Gallery, Oslo.",
        "Guernica":         "Picasso, 1937. Anti-war. Bombing of Guernica. Reina Sofía, Madrid.",
        "Water_Lilies":     "Monet, 1906-1926 series. Impressionist masterpieces. Orangerie, Paris.",
        "The_Creation_of_Adam":"Michelangelo, 1512. Sistine Chapel ceiling, Vatican.",
        "Las_Meninas":      "Velázquez, 1656. Complex mirror/viewer relationship. Prado, Madrid.",
        "The_Birth_of_Venus":"Botticelli, c.1485. Florentine Renaissance. Uffizi, Florence.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 3 — LITERATURE
# ═══════════════════════════════════════════════════

LITERATURE = {
    "Literary_Periods": {
        "Ancient":          "Homer (Iliad, Odyssey), Virgil (Aeneid), Sappho, Plato.",
        "Medieval":         "Dante (Divine Comedy), Chaucer (Canterbury Tales), Beowulf.",
        "Renaissance":      "Shakespeare, Cervantes (Don Quixote), Marlowe.",
        "Enlightenment":    "Voltaire, Swift, Defoe (Robinson Crusoe), Pope.",
        "Romantic":         "Wordsworth, Keats, Byron, Shelley, Blake.",
        "Victorian":        "Dickens, Eliot, Hardy, Brontës, Thackeray.",
        "Modernism":        "Joyce, Woolf, Eliot (Waste Land), Pound, Kafka, Hemingway.",
        "Postmodernism":    "Pynchon, DeLillo, Nabokov, Borges, Calvino.",
        "Contemporary":     "Toni Morrison, Salman Rushdie, Kazuo Ishiguro, Chimamanda Adichie.",
    },
    "Literary_Genres": {
        "Novel":            "Long prose fiction. Character, plot, setting, theme.",
        "Short_Story":      "Brief, single effect. Chekhov, Carver, Alice Munro.",
        "Poetry":           "Compressed language, imagery, rhythm, sound.",
        "Drama":            "Written for performance. Dialogue and action.",
        "Essay":            "Non-fiction prose exploring ideas. Montaigne invented the form.",
        "Epic":             "Long narrative poem. Hero, journey, cosmic stakes. Homer, Milton.",
        "Tragedy":          "Protagonist's fatal flaw leads to downfall. Aristotle's catharsis.",
        "Comedy":           "Light treatment, happy ending. Social criticism through laughter.",
        "Satire":           "Irony/humour to critique society. Swift, Voltaire, Orwell.",
        "Gothic":           "Dark atmosphere, horror, supernatural. Poe, Shelley, Stoker.",
        "Science_Fiction":  "Technology/science speculation. Asimov, Le Guin, Philip K. Dick.",
        "Magic_Realism":    "Magical in realistic setting. García Márquez, Rushdie.",
    },
    "Narrative_Techniques": {
        "Point_of_View": {
            "First_Person":   "I narrate. Intimate, limited perspective.",
            "Second_Person":  "You — unusual. Addresses reader directly.",
            "Third_Limited":  "He/she — follows one character's thoughts.",
            "Third_Omniscient":"Knows all characters' thoughts. God-like narrator.",
            "Unreliable":     "Narrator whose credibility is compromised.",
        },
        "Structure": {
            "Linear":         "Chronological order.",
            "In_Medias_Res":  "Begins in the middle of action.",
            "Frame_Narrative":"Story within a story.",
            "Stream_of_Consciousness":"Interior monologue, unfiltered thoughts. Joyce, Woolf.",
            "Non_linear":     "Flashbacks, analepsis, prolepsis.",
        },
        "Narrative_Devices": {
            "Foreshadowing":  "Hints at future events.",
            "Motif":          "Recurring element with symbolic meaning.",
            "Symbol":         "Object representing abstract idea.",
            "Archetype":      "Universal character type or pattern.",
            "Allegory":       "Narrative with second, symbolic meaning throughout.",
            "Irony":          "Verbal/dramatic/situational discrepancy between appearance and reality.",
            "Pathetic_Fallacy":"Nature reflects human emotion.",
        }
    },
    "World_Literature_Landmarks": {
        "Don_Quixote":          "Cervantes, 1605/1615. First modern novel. Spain.",
        "Divine_Comedy":        "Dante, 1308-1320. Hell, Purgatory, Paradise. Italy.",
        "One_Hundred_Years":    "García Márquez, 1967. Magic realism. Colombia.",
        "In_Search_of_Lost_Time":"Proust, 7 volumes, 1913-1927. Memory, time. France.",
        "War_and_Peace":        "Tolstoy, 1869. Napoleonic Russia. 1,200+ pages.",
        "Mahabharata":          "Ancient Sanskrit epic. ~1.8 million words.",
        "Things_Fall_Apart":    "Chinua Achebe, 1958. Colonialism in Nigeria.",
        "House_of_Spirits":     "Isabel Allende, 1982. Magic realism. Chile.",
        "Midnight_Children":    "Salman Rushdie, 1981. Indian independence. Magic realism.",
        "The_Tale_of_Genji":    "Murasaki Shikibu, c.1008. Possibly first novel. Japan.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 4 — FILM
# ═══════════════════════════════════════════════════

FILM = {
    "Film_History": {
        "Silent_Era":       "1895-1927. Lumière Brothers, Méliès, D.W. Griffith, Chaplin, Keaton.",
        "Golden_Age":       "1930s-60s. Studio system. Orson Welles (Citizen Kane), Hitchcock, Ford.",
        "New_Wave":         "1950s-70s. French Nouvelle Vague (Godard, Truffaut). Italian neorealism.",
        "New_Hollywood":    "1967-1980. Auteur directors. Coppola, Scorsese, Spielberg, Kubrick.",
        "Blockbuster_Era":  "1975+. Jaws, Star Wars changed Hollywood economics.",
        "Independent":      "1980s+. Sundance. Jarmusch, Lynch, the Coen Brothers.",
        "Digital_Era":      "1990s+. Digital cinematography, CGI. Matrix, Lord of the Rings.",
        "Streaming":        "2010s+. Netflix, etc. Changed distribution and production.",
    },
    "Cinematic_Techniques": {
        "Camera_Shots": {
            "Extreme_Wide":   "Establishes setting. Character tiny in landscape.",
            "Wide":           "Setting + character. Full body visible.",
            "Medium":         "Waist up. Most common for dialogue.",
            "Close_Up":       "Face. Emotion.",
            "Extreme_Close":  "Detail. Eye, hand, object.",
            "Over_Shoulder":  "Conversation. Subject in foreground, speaker behind.",
            "POV":            "Camera = character's eyes.",
            "Dutch_Angle":    "Tilted camera. Unease, tension.",
        },
        "Camera_Movement": {
            "Pan":            "Horizontal rotation on fixed axis.",
            "Tilt":           "Vertical rotation on fixed axis.",
            "Dolly":          "Camera moves toward/away on tracks.",
            "Tracking":       "Follows subject moving laterally.",
            "Crane":          "Vertical movement, often dramatic reveals.",
            "Steadicam":      "Stabilised handheld. Smooth but organic.",
            "Handheld":       "Shaky. Urgency, realism, chaos.",
            "Zoom":           "Lens change. Different feel to dolly.",
        },
        "Editing": {
            "Cut":            "Instant transition. Most common.",
            "Dissolve":       "Fade between shots. Time passing.",
            "Fade":           "To/from black. Beginning/end of sequence.",
            "Montage":        "Rapid sequence of images. Eisenstein's theory.",
            "Match_Cut":      "Visual or action match between shots.",
            "Jump_Cut":       "Jarring cut within same subject. Godard.",
            "Cross_Cutting":  "Parallel action in different locations.",
            "180_Degree_Rule":"Characters should stay on same side of screen.",
        },
        "Sound": {
            "Diegetic":       "Sound characters can hear (dialogue, footsteps).",
            "Non_Diegetic":   "Score, narration — only audience hears.",
            "Leitmotif":      "Musical theme for character/idea. Williams, Morricone.",
            "Foley":          "Sound effects created in studio.",
        }
    },
    "Film_Genres": {
        "Drama":        "Character study, emotional depth.",
        "Comedy":       "Slapstick, romantic, satirical, dark comedy.",
        "Thriller":     "Suspense, tension, danger.",
        "Horror":       "Fear, supernatural or psychological.",
        "Action":       "Physical feats, stunts, conflict.",
        "Sci_Fi":       "Speculative technology, space, future societies.",
        "Western":      "American frontier mythology.",
        "Documentary":  "Non-fiction. Observational, participatory, expository.",
        "Animation":    "Disney, Pixar, Studio Ghibli, anime.",
        "Film_Noir":    "1940s-50s. Dark, cynical, moral ambiguity. Low-key lighting.",
        "Neo_Noir":     "Modern noir aesthetics. Blade Runner, LA Confidential.",
    },
    "Influential_Films": {
        "Citizen_Kane":     "Welles, 1941. Deep focus, non-linear narrative. Often #1 greatest.",
        "Seven_Samurai":    "Kurosawa, 1954. Template for ensemble action films.",
        "Bicycle_Thieves":  "De Sica, 1948. Italian neorealism masterpiece.",
        "Breathless":       "Godard, 1960. French New Wave. Jump cuts.",
        "2001_Space_Odyssey":"Kubrick, 1968. Ambiguous, philosophical, stunning visuals.",
        "Apocalypse_Now":   "Coppola, 1979. Vietnam War, Conrad's Heart of Darkness.",
        "Tokyo_Story":      "Ozu, 1953. Family, change, acceptance. Pillow shots.",
        "Battleship_Potemkin":"Eisenstein, 1925. Montage theory demonstrated.",
        "Persona":          "Bergman, 1966. Identity, consciousness, psyche.",
        "Rashomon":         "Kurosawa, 1950. Subjective truth, multiple perspectives.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 5 — ARCHITECTURE
# ═══════════════════════════════════════════════════

ARCHITECTURE = {
    "Historical_Styles": {
        "Egyptian":         "3000-30 BCE. Massive scale, permanence. Pyramids, temples.",
        "Greek":            "600-31 BCE. Orders: Doric, Ionic, Corinthian. Parthenon.",
        "Roman":            "500 BCE-500 CE. Arches, vaults, concrete. Pantheon, Colosseum.",
        "Byzantine":        "330-1453 CE. Domes, mosaics. Hagia Sophia.",
        "Romanesque":       "900-1200. Thick walls, round arches, heavy. Durham Cathedral.",
        "Gothic":           "1100-1500. Pointed arches, flying buttresses, light. Notre-Dame.",
        "Renaissance":      "1400-1600. Classical revival, proportion, symmetry. Brunelleschi.",
        "Baroque":          "1600-1750. Drama, grandeur, ornamentation. Versailles.",
        "Neoclassical":     "1750-1850. Greek/Roman purity. US Capitol, Paris Panthéon.",
        "Arts_and_Crafts":  "1880-1920. Handcraft, natural materials. Reaction to industrialism.",
        "Art_Nouveau":      "1890-1910. Organic forms, decorative. Gaudí, Horta.",
        "Modernism":        "1920s+. Form follows function. Le Corbusier, Mies, Gropius.",
        "Brutalism":        "1950-70s. Raw concrete, bold. Barbican London, Unite d'Habitation.",
        "Postmodernism":    "1970s+. Historical references, irony. Venturi.",
        "Deconstructivism": "1980s+. Fragmented, non-linear. Gehry (Bilbao), Hadid, Libeskind.",
        "Parametric":       "2000s+. Algorithmic design. Zaha Hadid Architects.",
    },
    "Architectural_Elements": {
        "Column_Orders": {
            "Doric":    "Simple capital. Parthenon. Sturdy.",
            "Ionic":    "Scroll (volute) capital. Temple of Artemis.",
            "Corinthian":"Acanthus leaf capital. Most ornate.",
        },
        "Structural": {
            "Arch":         "Transfers load around opening. Roman innovation.",
            "Vault":        "Extended arch. Barrel, groin, ribbed.",
            "Dome":         "Rotated arch. Pantheon, St Peter's, Hagia Sophia.",
            "Flying_Buttress":"External arch transmitting roof thrust. Gothic.",
            "Cantilever":   "Extends beyond support without external bracing.",
            "Curtain_Wall": "Non-structural glass/metal exterior cladding. Modern.",
        }
    },
    "Seven_Wonders_Ancient": [
        "Great Pyramid of Giza (only surviving)",
        "Hanging Gardens of Babylon",
        "Temple of Artemis at Ephesus",
        "Statue of Zeus at Olympia",
        "Mausoleum at Halicarnassus",
        "Colossus of Rhodes",
        "Lighthouse of Alexandria",
    ],
    "Modern_Icons": {
        "Eiffel_Tower":         "Gustave Eiffel, 1889. Paris. 324m. Iron lattice.",
        "Empire_State":         "Shreve, Lamb & Harmon, 1931. NYC. Art Deco.",
        "Sydney_Opera_House":   "Jørn Utzon, 1973. Shell vaults. UNESCO World Heritage.",
        "Sagrada_Família":      "Gaudí, begun 1882, ongoing. Barcelona. Gothic-Art Nouveau.",
        "Guggenheim_Bilbao":    "Frank Gehry, 1997. Titanium curves. Deconstructivism.",
        "Burj_Khalifa":         "Adrian Smith, 2010. Dubai. 828m. World's tallest.",
        "Shanghai_Tower":       "Gensler, 2015. 632m. Spiralling form.",
        "CCTV_Headquarters":    "Rem Koolhaas, 2012. Beijing. Looping form.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 6 — PHOTOGRAPHY
# ═══════════════════════════════════════════════════

PHOTOGRAPHY = {
    "Exposure_Triangle": {
        "Aperture": {
            "definition":   "Size of lens opening. f-stop (f/1.4 to f/22).",
            "low_f_number": "Wide aperture. More light. Shallow depth of field. f/1.4",
            "high_f_number":"Narrow aperture. Less light. Deep depth of field. f/22",
            "creative_use": "f/1.4-f/2.8 for portraits (blurred background). f/8-f/16 for landscapes.",
        },
        "Shutter_Speed": {
            "definition":   "Time sensor exposed to light. 1/8000s to 30s.",
            "fast":         "Freeze motion. 1/500s+ for sports.",
            "slow":         "Motion blur, light trails. Creative. Tripod needed <1/60s.",
            "reciprocal":   "1/focal length = minimum handheld speed (e.g. 1/50s for 50mm lens).",
        },
        "ISO": {
            "definition":   "Sensor sensitivity to light.",
            "low_ISO":      "100-200. Clean image, low noise. Bright conditions.",
            "high_ISO":     "3200-12800+. Noisy/grainy. Low light.",
            "modern_cameras":"ISO 6400 usable on many modern cameras.",
        }
    },
    "Composition_Rules": {
        "Rule_of_Thirds":   "Divide frame into 3×3 grid. Place subject at intersections.",
        "Leading_Lines":    "Lines draw eye into frame and toward subject.",
        "Framing":          "Use elements to frame main subject. Door, trees, windows.",
        "Symmetry":         "Powerful when perfect. Reflections, architecture.",
        "Foreground_Interest":"Add depth with interesting foreground elements.",
        "Negative_Space":   "Empty space around subject emphasises it.",
        "Golden_Ratio":     "Phi spiral — more nuanced than rule of thirds.",
        "Odd_Numbers":      "Groups of 3 or 5 more visually appealing than even.",
    },
    "Photography_Genres": {
        "Portrait":         "People, character, expression.",
        "Landscape":        "Natural environments. Golden hour (1hr after sunrise/before sunset).",
        "Street":           "Candid public life. Decisive moment (Henri Cartier-Bresson).",
        "Documentary":      "Tell stories, record history.",
        "Wildlife":         "Animals in natural habitat. Long lenses, patience.",
        "Architecture":     "Buildings. Wide angle, tilt-shift for correction.",
        "Macro":            "Extreme close-up. Insects, flowers, textures.",
        "Astrophotography": "Stars, Milky Way, planets. Long exposure, dark skies.",
        "Sports":           "Fast action. Long telephoto, continuous autofocus.",
        "Product":          "Commercial photography. Controlled lighting.",
    },
    "Post_Processing": {
        "RAW_vs_JPEG":      "RAW = uncompressed sensor data, full editing latitude. JPEG = processed in-camera.",
        "Key_Adjustments":  ["Exposure","White balance","Highlights/shadows","Contrast",
                             "Clarity/texture","Colour grading","Noise reduction","Sharpening"],
        "Software":         ["Adobe Lightroom (industry standard)","Capture One","Darktable (free)",
                             "Photoshop (compositing, retouching)","Luminar"],
        "Colour_Profiles":  {"sRGB":"Web use. Standard monitors.",
                             "Adobe_RGB":"Print. Wider gamut.",
                             "ProPhoto_RGB":"Widest. Editing only."},
    }
}

def run(query: str) -> str:
    import json
    q = query.lower()

    if "music" in q or "scale" in q or "chord" in q or "note" in q or "rhythm" in q:
        if "scale" in q or "mode" in q:
            return json.dumps(MUSIC_THEORY["Notes_and_Scales"]["Modes"], indent=2)
        if "chord" in q or "progression" in q:
            return json.dumps(MUSIC_THEORY["Chords"]["Chord_Progressions"], indent=2)
        if "interval" in q:
            return json.dumps(MUSIC_THEORY["Intervals"], indent=2)
        if "rhythm" in q or "time signature" in q or "tempo" in q:
            return json.dumps(MUSIC_THEORY["Rhythm_and_Meter"]["Tempo_Markings"], indent=2)
        if "genre" in q or "jazz" in q or "blues" in q or "rock" in q:
            return json.dumps(MUSIC_THEORY["Music_Genres_History"]["Popular_Genres"], indent=2)
        if "classical" in q or "baroque" in q or "romantic period" in q:
            return json.dumps(MUSIC_THEORY["Music_Genres_History"]["Classical_Periods"], indent=2)
        return json.dumps(MUSIC_THEORY["Notes_and_Scales"], indent=2)

    if "art" in q or "painting" in q or "artist" in q or "movement" in q:
        if "movement" in q or "period" in q or "history" in q:
            return json.dumps(ART_HISTORY["Western_Art_Movements"], indent=2)
        if "element" in q or "colour" in q or "line" in q:
            return json.dumps(ART_HISTORY["Art_Elements"], indent=2)
        if "famous" in q or "masterpiece" in q:
            return json.dumps(ART_HISTORY["Famous_Works"], indent=2)
        return json.dumps(ART_HISTORY["Art_Principles"], indent=2)

    if "literature" in q or "novel" in q or "poem" in q or "author" in q or "literary" in q:
        if "period" in q or "history" in q:
            return json.dumps(LITERATURE["Literary_Periods"], indent=2)
        if "technique" in q or "narrative" in q or "point of view" in q:
            return json.dumps(LITERATURE["Narrative_Techniques"]["Point_of_View"], indent=2)
        if "genre" in q:
            return json.dumps(LITERATURE["Literary_Genres"], indent=2)
        if "world" in q or "landmark" in q:
            return json.dumps(LITERATURE["World_Literature_Landmarks"], indent=2)
        return json.dumps(list(LITERATURE["Literary_Periods"].keys()), indent=2)

    if "film" in q or "cinema" in q or "movie" in q or "cinemat" in q:
        if "technique" in q or "shot" in q or "camera" in q:
            return json.dumps(FILM["Cinematic_Techniques"]["Camera_Shots"], indent=2)
        if "editing" in q or "cut" in q or "montage" in q:
            return json.dumps(FILM["Cinematic_Techniques"]["Editing"], indent=2)
        if "history" in q or "era" in q:
            return json.dumps(FILM["Film_History"], indent=2)
        if "genre" in q:
            return json.dumps(FILM["Film_Genres"], indent=2)
        if "influential" in q or "greatest" in q:
            return json.dumps(FILM["Influential_Films"], indent=2)
        return json.dumps(FILM["Film_History"], indent=2)

    if "architect" in q or "building" in q or "style" in q:
        if "style" in q or "period" in q or "history" in q:
            return json.dumps(ARCHITECTURE["Historical_Styles"], indent=2)
        if "element" in q or "column" in q or "arch" in q:
            return json.dumps(ARCHITECTURE["Architectural_Elements"], indent=2)
        if "wonder" in q:
            return "\n".join(f"  {i+1}. {w}" for i,w in enumerate(ARCHITECTURE["Seven_Wonders_Ancient"]))
        if "modern" in q or "icon" in q:
            return json.dumps(ARCHITECTURE["Modern_Icons"], indent=2)
        return json.dumps(list(ARCHITECTURE["Historical_Styles"].keys()), indent=2)

    if "photo" in q or "camera" in q or "exposure" in q or "aperture" in q or "iso" in q:
        if "exposure" in q or "aperture" in q or "shutter" in q or "iso" in q:
            return json.dumps(PHOTOGRAPHY["Exposure_Triangle"], indent=2)
        if "composition" in q or "rule of third" in q:
            return json.dumps(PHOTOGRAPHY["Composition_Rules"], indent=2)
        if "genre" in q or "type" in q:
            return json.dumps(PHOTOGRAPHY["Photography_Genres"], indent=2)
        return json.dumps(PHOTOGRAPHY["Exposure_Triangle"], indent=2)

    return ("Arts & culture knowledge ready. Try:\n"
            "  • 'music scales and modes'\n"
            "  • 'chord progressions'\n"
            "  • 'music intervals'\n"
            "  • 'jazz and blues music history'\n"
            "  • 'art movements history'\n"
            "  • 'famous artworks'\n"
            "  • 'art elements colour'\n"
            "  • 'literary periods'\n"
            "  • 'narrative techniques'\n"
            "  • 'world literature landmarks'\n"
            "  • 'film history'\n"
            "  • 'camera shots techniques'\n"
            "  • 'film editing'\n"
            "  • 'architecture historical styles'\n"
            "  • 'seven wonders ancient'\n"
            "  • 'photography exposure triangle'\n"
            "  • 'composition rules photography'")

if __name__ == "__main__":
    print("Music theory sections:", list(MUSIC_THEORY.keys()))
    print("Art movements:", len(ART_HISTORY["Western_Art_Movements"]))
    print("Literary periods:", len(LITERATURE["Literary_Periods"]))
    print("Film techniques:", list(FILM["Cinematic_Techniques"].keys()))
