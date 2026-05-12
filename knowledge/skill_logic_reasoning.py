"""
skill_logic_reasoning.py
─────────────────────────
Deep logic and critical thinking knowledge for your AI.
Covers: Formal logic, proof techniques, argumentation,
        critical thinking, fallacies, probability reasoning,
        decision theory, cognitive science of reasoning.
No external dependencies.
"""

import itertools

# ═══════════════════════════════════════════════════
#  SECTION 1 — PROPOSITIONAL LOGIC
# ═══════════════════════════════════════════════════

PROPOSITIONAL_LOGIC = {
    "Connectives": {
        "Negation":         "¬P  (NOT P). True when P is false.",
        "Conjunction":      "P ∧ Q  (P AND Q). True only when both true.",
        "Disjunction":      "P ∨ Q  (P OR Q). True when at least one true.",
        "Implication":      "P → Q  (IF P THEN Q). False only when P true and Q false.",
        "Biconditional":    "P ↔ Q  (P IF AND ONLY IF Q). True when both same truth value.",
        "NAND":             "¬(P ∧ Q). False only when both true.",
        "NOR":              "¬(P ∨ Q). True only when both false.",
        "XOR":              "P ⊕ Q. True when exactly one is true.",
    },
    "Truth_Table_P_implies_Q": {
        "T_T": "True  (promise kept)",
        "T_F": "False (promise broken — only way implication is false)",
        "F_T": "True  (vacuously true)",
        "F_F": "True  (vacuously true)",
        "note": "P→Q is logically equivalent to ¬P∨Q",
    },
    "Logical_Equivalences": {
        "Double_Negation":  "¬¬P ≡ P",
        "De_Morgan_1":      "¬(P∧Q) ≡ ¬P∨¬Q",
        "De_Morgan_2":      "¬(P∨Q) ≡ ¬P∧¬Q",
        "Contrapositive":   "P→Q ≡ ¬Q→¬P",
        "Implication":      "P→Q ≡ ¬P∨Q",
        "Biconditional":    "P↔Q ≡ (P→Q)∧(Q→P)",
        "Distributive_1":   "P∧(Q∨R) ≡ (P∧Q)∨(P∧R)",
        "Distributive_2":   "P∨(Q∧R) ≡ (P∨Q)∧(P∨R)",
        "Absorption_1":     "P∧(P∨Q) ≡ P",
        "Absorption_2":     "P∨(P∧Q) ≡ P",
        "Idempotent_1":     "P∧P ≡ P",
        "Idempotent_2":     "P∨P ≡ P",
        "Tautology":        "P∨¬P ≡ True",
        "Contradiction":    "P∧¬P ≡ False",
    },
    "Rules_of_Inference": {
        "Modus_Ponens":         "P, P→Q ⊢ Q  (affirm the antecedent)",
        "Modus_Tollens":        "¬Q, P→Q ⊢ ¬P  (deny the consequent)",
        "Hypothetical_Syllogism":"P→Q, Q→R ⊢ P→R",
        "Disjunctive_Syllogism":"P∨Q, ¬P ⊢ Q",
        "Addition":             "P ⊢ P∨Q",
        "Simplification":       "P∧Q ⊢ P",
        "Conjunction":          "P, Q ⊢ P∧Q",
        "Resolution":           "P∨Q, ¬P∨R ⊢ Q∨R",
        "Constructive_Dilemma": "P→Q, R→S, P∨R ⊢ Q∨S",
    }
}

def truth_table(variables: list, expression: str) -> list:
    """
    Generate truth table for a boolean expression.
    Use Python syntax: and, or, not
    Example: truth_table(['P','Q'], 'not P or Q')
    """
    rows = []
    for combo in itertools.product([False, True], repeat=len(variables)):
        env = dict(zip(variables, combo))
        try:
            result = eval(expression, {"__builtins__": {}}, env)
        except Exception as e:
            result = f"Error: {e}"
        rows.append({**{v: "T" if env[v] else "F" for v in variables},
                     "result": "T" if result else "F"})
    return rows

def check_tautology(variables: list, expression: str) -> dict:
    """Check if a formula is a tautology (always true)."""
    table  = truth_table(variables, expression)
    always_true = all(r["result"] == "T" for r in table)
    always_false = all(r["result"] == "F" for r in table)
    return {
        "expression":    expression,
        "is_tautology":  always_true,
        "is_contradiction": always_false,
        "is_contingent": not always_true and not always_false,
        "truth_table":   table
    }

# ═══════════════════════════════════════════════════
#  SECTION 2 — PREDICATE LOGIC
# ═══════════════════════════════════════════════════

PREDICATE_LOGIC = {
    "Quantifiers": {
        "Universal":    "∀x P(x)  — For all x, P(x) is true.",
        "Existential":  "∃x P(x)  — There exists at least one x where P(x) is true.",
        "Uniqueness":   "∃!x P(x) — There exists exactly one x where P(x) is true.",
    },
    "Negating_Quantifiers": {
        "¬∀x P(x)":     "≡ ∃x ¬P(x)  — Not all x have property P = some x lack P",
        "¬∃x P(x)":     "≡ ∀x ¬P(x)  — No x has property P = all x lack P",
    },
    "Syllogisms": {
        "Barbara":          "All M are P. All S are M. ∴ All S are P.",
        "Celarent":         "No M are P. All S are M. ∴ No S are P.",
        "Darii":            "All M are P. Some S are M. ∴ Some S are P.",
        "Ferio":            "No M are P. Some S are M. ∴ Some S are not P.",
        "Example_Valid":    "All humans are mortal. Socrates is human. ∴ Socrates is mortal.",
        "Example_Invalid":  "All cats are animals. All dogs are animals. ∴ All cats are dogs. (INVALID)",
    },
    "Predicate_Examples": {
        "∀x(Human(x)→Mortal(x))":   "All humans are mortal.",
        "∃x(Philosopher(x)∧Rich(x))":"Some philosophers are rich.",
        "∀x∀y(Loves(x,y)→Loves(y,x))":"Everyone who loves someone is loved back. (Not necessarily true!)",
        "∀x(¬∃y(BiggerThan(y,x)))":  "There is a biggest thing — probably false interpretation.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 3 — PROOF TECHNIQUES
# ═══════════════════════════════════════════════════

PROOF_TECHNIQUES = {
    "Direct_Proof": {
        "method":       "Assume P is true, show Q follows by logical steps.",
        "example":      "Prove: if n is even, n² is even. Let n=2k. n²=4k²=2(2k²). Even. QED.",
        "use_when":     "Straightforward chain of logic from hypothesis to conclusion.",
    },
    "Proof_by_Contradiction": {
        "method":       "Assume ¬P. Derive a contradiction. Therefore P must be true.",
        "example":      "Prove √2 is irrational. Assume √2 = a/b (lowest terms). Then 2b²=a², so a is even, a=2k. 2b²=4k², b²=2k², b is even. Contradicts lowest terms. QED.",
        "use_when":     "Hard to prove directly. Negation leads somewhere absurd.",
    },
    "Proof_by_Contrapositive": {
        "method":       "Prove ¬Q→¬P instead of P→Q (logically equivalent).",
        "example":      "Prove: if n² is odd, n is odd. Contrapositive: if n is even, n² is even. n=2k, n²=4k². Done.",
        "use_when":     "Negated conclusion is easier to work with.",
    },
    "Proof_by_Induction": {
        "method":       "Base case + inductive step (assume true for n, prove for n+1).",
        "example":      "Prove 1+2+...+n = n(n+1)/2. Base: n=1, 1=1(2)/2 ✓. Step: assume true for n. 1+...+n+(n+1) = n(n+1)/2 + (n+1) = (n+1)(n+2)/2. QED.",
        "use_when":     "Proving statements about all natural numbers.",
        "Strong_Induction":"Assume true for ALL k<n, prove for n. More powerful.",
    },
    "Proof_by_Cases": {
        "method":       "Split into exhaustive cases, prove each.",
        "example":      "Prove n²+n is even for all integers. Case 1: n even. n=2k, n²+n=4k²+2k=2(2k²+k). Even. Case 2: n odd. n=2k+1, n²+n=(2k+1)²+(2k+1)=4k²+6k+2=2(2k²+3k+1). Even. QED.",
    },
    "Existence_Proofs": {
        "Constructive":     "Explicitly exhibit the object. Stronger.",
        "Non_Constructive": "Show something must exist without finding it. Pigeonhole, intermediate value theorem.",
    },
    "Common_Proof_Pitfalls": [
        "Circular reasoning — using what you're trying to prove.",
        "Division by zero — check denominators.",
        "Incorrect generalisation from examples.",
        "Assuming the converse (P→Q ≠ Q→P).",
        "Missing cases in case analysis.",
        "Induction: forgetting base case or incorrect inductive step.",
    ]
}

# ═══════════════════════════════════════════════════
#  SECTION 4 — FALLACIES (COMPREHENSIVE)
# ═══════════════════════════════════════════════════

FALLACIES = {
    "Formal": {
        "Affirming_Consequent": "P→Q, Q ⊢ P  INVALID. (If it rains, ground wet. Ground wet, so it rained.) Other causes possible.",
        "Denying_Antecedent":   "P→Q, ¬P ⊢ ¬Q  INVALID. (If sick, miss work. Not sick, so won't miss work.) Other reasons possible.",
        "Undistributed_Middle": "All A are B. All C are B. ∴ All A are C. INVALID.",
        "Illicit_Major":        "Distribution error in categorical syllogism.",
        "Fallacy_of_Four_Terms":"Syllogism uses four terms, not three. Equivocation.",
    },
    "Informal_Relevance": {
        "Ad_Hominem":           "Attack person, not argument. 'You can't trust his economics — he's a criminal.'",
        "Tu_Quoque":            "You do it too. 'You criticise lying but you lied too!'",
        "Appeal_to_Authority":  "Expert said so, therefore true. Authority must be relevant and genuine.",
        "Appeal_to_Tradition":  "We've always done it this way.",
        "Appeal_to_Nature":     "Natural = good. Unnatural = bad.",
        "Appeal_to_Popularity": "Everyone believes it, so it must be true.",
        "Red_Herring":          "Distract with irrelevant point.",
        "Straw_Man":            "Misrepresent opponent's view to attack it more easily.",
        "False_Dichotomy":      "Only two options presented when more exist.",
        "Genetic_Fallacy":      "Dismiss argument based on its origin, not merit.",
        "Guilt_by_Association": "X associates with Y who is bad, so X is bad.",
    },
    "Informal_Induction": {
        "Hasty_Generalisation": "Draw broad conclusion from few examples.",
        "Biased_Sample":        "Sample not representative of population.",
        "Anecdotal_Evidence":   "Personal story as substitute for data.",
        "Post_Hoc":             "A followed B, therefore A caused B. Correlation ≠ causation.",
        "Cum_Hoc":              "A and B correlate, therefore A causes B.",
        "Slippery_Slope":       "A will lead to B which leads to C (extreme). Without showing mechanism.",
        "Texas_Sharpshooter":   "Cherry-pick data that fits, ignore rest. See patterns in noise.",
        "Base_Rate_Neglect":    "Ignore prior probability. Medical test false positive problem.",
        "Gambler's_Fallacy":    "Past independent events affect future ones. Coin has no memory.",
        "Hot_Hand_Fallacy":     "Believing runs of success continue due to 'momentum'.",
    },
    "Informal_Ambiguity": {
        "Equivocation":         "Use word with multiple meanings ambiguously. 'Sharp lawyer is good. Knife is sharp. Knife would be good lawyer.'",
        "Amphiboly":            "Grammatical ambiguity. 'Save soap and waste paper.'",
        "Composition":          "What's true of parts is true of whole. 'Each player is good, so team will be good.'",
        "Division":             "What's true of whole is true of parts. 'Team is best, so every player is best.'",
        "Accent":               "Emphasis changes meaning. 'I never said she stole money' — 7 meanings.",
    },
    "Informal_Presumption": {
        "Begging_the_Question":"Conclusion is hidden in premises. Circular reasoning.",
        "False_Cause":          "Incorrectly identifies cause.",
        "Complex_Question":     "'Have you stopped beating your wife?' Assumes guilt.",
        "Perfectionist_Fallacy":"Must be perfect or worthless. False dichotomy variant.",
        "Is_Ought":             "Hume. Cannot derive 'ought' from 'is'. Naturalistic fallacy.",
        "Moralistic_Fallacy":   "Reverse is_ought. What ought to be must be.",
        "Appeal_to_Motive":     "Dismiss argument by questioning ulterior motive.",
        "Nirvana_Fallacy":      "Compare real solution to perfect ideal.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 5 — CRITICAL THINKING
# ═══════════════════════════════════════════════════

CRITICAL_THINKING = {
    "Argument_Analysis": {
        "Identify_Conclusion":  "What is the main claim being made?",
        "Identify_Premises":    "What reasons are given to support it?",
        "Identify_Assumptions": "What unstated beliefs does the argument rely on?",
        "Evaluate_Evidence":    "Is evidence relevant, sufficient, credible?",
        "Consider_Alternatives":"Are there other explanations or conclusions?",
        "Check_Validity":       "If premises true, must conclusion be true?",
        "Check_Soundness":      "Valid AND premises actually true?",
    },
    "Argument_Strength": {
        "Deductive_Valid":      "Conclusion necessarily follows from premises.",
        "Deductive_Invalid":    "Conclusion does not necessarily follow.",
        "Inductive_Strong":     "Premises make conclusion probable.",
        "Inductive_Weak":       "Premises provide little support for conclusion.",
        "Cogent":               "Inductively strong + true premises.",
        "Sound":                "Deductively valid + true premises.",
    },
    "Evaluating_Sources": {
        "SIFT_Method": {
            "Stop":     "Pause before reading/sharing. Check emotional reaction.",
            "Investigate":"Who made this? Check the source's track record.",
            "Find_Coverage":"Look for other coverage. What do other sources say?",
            "Trace_Claims":"Find original source of claim, image, or study.",
        },
        "Lateral_Reading":"Check what others say about the source, not just what source says about itself.",
        "Authority_Checklist":["Are they expert in relevant field?","Do other experts agree?",
                               "Can they explain their reasoning?","Do they have conflicts of interest?"],
    },
    "Scientific_Reasoning": {
        "Falsifiability":       "Popper: a claim is scientific only if it could in principle be falsified.",
        "Occam's_Razor":        "Among competing explanations, prefer the simpler one.",
        "Parsimony":            "Don't multiply entities beyond necessity.",
        "Sagan_Standard":       "'Extraordinary claims require extraordinary evidence.'",
        "Hitchens_Razor":       "'What can be asserted without evidence can be dismissed without evidence.'",
        "Steel_Man":            "Represent opponent's argument in its strongest form before critiquing.",
        "Principle_of_Charity": "Interpret ambiguous argument in its best light.",
        "Falsification_vs_Verification":"Cannot prove universal statement true by examples, only false by counterexample.",
    },
    "Cognitive_Distortions": {
        "All_or_Nothing":       "Black and white thinking. No middle ground.",
        "Catastrophising":      "Worst case scenario assumed.",
        "Mind_Reading":         "Assuming you know what others think.",
        "Personalisation":      "Taking blame for things outside your control.",
        "Should_Statements":    "Rigid rules about how you or others must behave.",
        "Emotional_Reasoning":  "Feeling something is true means it is.",
        "Mental_Filter":        "Focus only on negative, filter out positive.",
        "Overgeneralisation":   "One event as a pattern: 'I always fail.'",
        "Labelling":            "Attach global label from single event: 'I'm a loser.'",
        "Magnification":        "Blow problems out of proportion.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 6 — PROBABILITY AND DECISION THEORY
# ═══════════════════════════════════════════════════

PROBABILITY_REASONING = {
    "Bayes_Theorem": {
        "formula":          "P(H|E) = P(E|H) × P(H) / P(E)",
        "components":       {"Prior P(H)":"Probability of hypothesis before evidence.",
                             "Likelihood P(E|H)":"How probable evidence given hypothesis.",
                             "Posterior P(H|E)":"Updated probability after evidence.",
                             "Marginal P(E)":"Total probability of evidence."},
        "Medical_Example":  {
            "scenario":     "Disease prevalence 1%. Test 95% sensitive, 95% specific.",
            "positive_test_result":"P(disease|positive) ≈ 16% — not 95%! Base rate matters enormously.",
            "lesson":       "Even accurate tests have many false positives when disease is rare.",
        },
        "Updating_Beliefs": "Start with prior, update with evidence, get posterior. Repeat.",
    },
    "Common_Probability_Errors": {
        "Base_Rate_Neglect":    "Ignoring prior probability. Most common Bayesian error.",
        "Conjunction_Fallacy":  "P(A∧B) ≤ P(A) always. Linda problem: feminist bank teller.",
        "Availability_Bias":    "Overestimate probability of memorable/recent events.",
        "Gambler's_Fallacy":    "Independent events don't have 'memory'. Each coin flip is fresh.",
        "Prosecutor's_Fallacy": "P(evidence|innocent) ≠ P(innocent|evidence).",
        "Neglect_of_Probability":"0.001% risk treated as either impossible or certain.",
        "Scope_Insensitivity":  "Save 2000 vs 200,000 birds — people donate similar amounts.",
    },
    "Decision_Theory": {
        "Expected_Value":       "EV = Σ(probability × outcome). Choose highest EV.",
        "Expected_Utility":     "Account for diminishing marginal utility. Risk aversion justified.",
        "Maximin":              "Choose option with best worst-case outcome. Risk-averse.",
        "Maximax":              "Choose option with best best-case outcome. Risk-seeking.",
        "Minimax_Regret":       "Minimise maximum regret (opportunity cost).",
        "Pascal_Wager":         "Infinite expected utility argument. Criticised for multiplying infinities.",
        "Pascal_Mugging":       "Tiny probability of huge outcome dominates expected value. Problem for EV.",
        "Risk_Aversion":        "Prefer certain outcome to gamble with same expected value. Concave utility.",
        "Prospect_Theory":      "Kahneman: people weight losses more than gains. Probability distortion.",
    },
    "Game_Theory_Basics": {
        "Nash_Equilibrium":     "No player can improve by unilaterally changing strategy.",
        "Dominant_Strategy":    "Best regardless of what others do.",
        "Prisoners_Dilemma":    "Both defect though both cooperating gives better collective outcome.",
        "Stag_Hunt":            "Cooperate for big prize or defect for safe small prize.",
        "Coordination_Game":    "Both players benefit from matching choices.",
        "Zero_Sum":             "One player's gain = another's loss. Poker, chess.",
        "Non_Zero_Sum":         "Gains and losses need not cancel. Trade, cooperation.",
        "Repeated_Games":       "Cooperation easier with repeated interaction. Tit-for-tat strategy.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 7 — SET THEORY
# ═══════════════════════════════════════════════════

SET_THEORY = {
    "Basic_Operations": {
        "Union":        "A∪B — elements in A or B or both.",
        "Intersection": "A∩B — elements in both A and B.",
        "Difference":   "A\\B — elements in A but not B.",
        "Complement":   "A' or Ā — elements not in A (relative to universal set).",
        "Symmetric_Diff":"A△B — elements in A or B but not both.",
        "Power_Set":    "P(A) — set of all subsets. |P(A)| = 2^|A|.",
        "Cartesian":    "A×B — all ordered pairs (a,b) where a∈A and b∈B.",
    },
    "Cardinality": {
        "Finite":       "|A| = number of elements.",
        "Countably_Infinite":"Same cardinality as natural numbers. Integers, rationals.",
        "Uncountable":  "Cannot be listed. Reals. Cantor's diagonal argument.",
        "Cantors_Theorem":"Power set always strictly larger than original set.",
        "Aleph_0":      "ℵ₀ — smallest infinite cardinal. Cardinality of natural numbers.",
        "Continuum":    "ℝ has cardinality 2^ℵ₀. 'Uncountably infinite.'",
    },
    "Relations": {
        "Reflexive":    "aRa for all a. 'Is equal to' is reflexive.",
        "Symmetric":    "aRb → bRa. 'Is sibling of'.",
        "Transitive":   "aRb and bRc → aRc. 'Is less than'.",
        "Equivalence":  "Reflexive + symmetric + transitive. Partitions set into classes.",
        "Partial_Order":"Reflexive + antisymmetric + transitive. ≤ on integers.",
        "Total_Order":  "Partial order where any two elements comparable.",
        "Function":     "Relation where each input maps to exactly one output.",
    }
}

def run(query: str) -> str:
    import json
    q = query.lower()

    if "truth table" in q or "tautology" in q or "propositional" in q:
        if "equivalence" in q:
            return json.dumps(PROPOSITIONAL_LOGIC["Logical_Equivalences"], indent=2)
        if "inference" in q or "modus" in q:
            return json.dumps(PROPOSITIONAL_LOGIC["Rules_of_Inference"], indent=2)
        if "connective" in q or "operator" in q:
            return json.dumps(PROPOSITIONAL_LOGIC["Connectives"], indent=2)
        # Generate truth table for P implies Q as example
        table = truth_table(["P","Q"], "(not P) or Q")
        return f"Truth table for P→Q (¬P∨Q):\n" + "\n".join(
            f"  P={r['P']} Q={r['Q']} → {r['result']}" for r in table)

    if "predicate" in q or "quantifier" in q or "syllogism" in q or "∀" in q or "∃" in q:
        if "syllogism" in q:
            return json.dumps(PREDICATE_LOGIC["Syllogisms"], indent=2)
        if "negate" in q or "negat" in q:
            return json.dumps(PREDICATE_LOGIC["Negating_Quantifiers"], indent=2)
        return json.dumps(PREDICATE_LOGIC["Quantifiers"], indent=2)

    if "proof" in q or "induction" in q or "contradiction" in q:
        if "induction" in q:
            return json.dumps(PROOF_TECHNIQUES["Proof_by_Induction"], indent=2)
        if "contradiction" in q:
            return json.dumps(PROOF_TECHNIQUES["Proof_by_Contradiction"], indent=2)
        if "contrapositive" in q:
            return json.dumps(PROOF_TECHNIQUES["Proof_by_Contrapositive"], indent=2)
        if "pitfall" in q or "mistake" in q:
            return "\n".join(f"  • {p}" for p in PROOF_TECHNIQUES["Common_Proof_Pitfalls"])
        return json.dumps(list(PROOF_TECHNIQUES.keys()), indent=2)

    if "fallac" in q:
        if "formal" in q:
            return json.dumps(FALLACIES["Formal"], indent=2)
        if "informal" in q or "relevance" in q:
            return json.dumps(FALLACIES["Informal_Relevance"], indent=2)
        if "induction" in q or "statistical" in q:
            return json.dumps(FALLACIES["Informal_Induction"], indent=2)
        if "ambiguit" in q:
            return json.dumps(FALLACIES["Informal_Ambiguity"], indent=2)
        if "presump" in q:
            return json.dumps(FALLACIES["Informal_Presumption"], indent=2)
        # Return all fallacies flattened
        all_fallacies = {}
        for cat in FALLACIES.values():
            all_fallacies.update(cat)
        return json.dumps(all_fallacies, indent=2)

    if "critical thinking" in q or "argument" in q or "reasoning" in q:
        if "source" in q or "evaluate" in q or "sift" in q:
            return json.dumps(CRITICAL_THINKING["Evaluating_Sources"], indent=2)
        if "scientific" in q or "falsif" in q or "occam" in q:
            return json.dumps(CRITICAL_THINKING["Scientific_Reasoning"], indent=2)
        if "distortion" in q or "cognitive distort" in q:
            return json.dumps(CRITICAL_THINKING["Cognitive_Distortions"], indent=2)
        if "analyse" in q or "analyze" in q or "argument" in q:
            return json.dumps(CRITICAL_THINKING["Argument_Analysis"], indent=2)
        return json.dumps(CRITICAL_THINKING["Scientific_Reasoning"], indent=2)

    if "bayes" in q or "probability" in q or "prior" in q or "posterior" in q:
        if "bayes" in q or "prior" in q:
            return json.dumps(PROBABILITY_REASONING["Bayes_Theorem"], indent=2)
        if "error" in q or "fallacy" in q or "bias" in q:
            return json.dumps(PROBABILITY_REASONING["Common_Probability_Errors"], indent=2)
        if "decision" in q or "expected value" in q:
            return json.dumps(PROBABILITY_REASONING["Decision_Theory"], indent=2)
        if "game theory" in q or "nash" in q or "prisoner" in q:
            return json.dumps(PROBABILITY_REASONING["Game_Theory_Basics"], indent=2)
        return json.dumps(PROBABILITY_REASONING["Bayes_Theorem"], indent=2)

    if "set theory" in q or "union" in q or "intersection" in q or "cardinality" in q:
        if "operation" in q or "union" in q or "intersection" in q:
            return json.dumps(SET_THEORY["Basic_Operations"], indent=2)
        if "cardinality" in q or "infinite" in q or "cantor" in q:
            return json.dumps(SET_THEORY["Cardinality"], indent=2)
        if "relation" in q or "equivalence" in q:
            return json.dumps(SET_THEORY["Relations"], indent=2)
        return json.dumps(SET_THEORY["Basic_Operations"], indent=2)

    return ("Logic & reasoning knowledge ready. Try:\n"
            "  • 'truth table propositional logic'\n"
            "  • 'logical equivalences'\n"
            "  • 'rules of inference modus ponens'\n"
            "  • 'quantifiers predicate logic'\n"
            "  • 'categorical syllogisms'\n"
            "  • 'proof by induction'\n"
            "  • 'proof by contradiction'\n"
            "  • 'all fallacies'\n"
            "  • 'formal fallacies'\n"
            "  • 'informal fallacies relevance'\n"
            "  • 'inductive fallacies'\n"
            "  • 'critical thinking argument analysis'\n"
            "  • 'scientific reasoning falsifiability'\n"
            "  • 'cognitive distortions'\n"
            "  • 'Bayes theorem probability'\n"
            "  • 'decision theory expected value'\n"
            "  • 'game theory Nash equilibrium'\n"
            "  • 'set theory operations'\n"
            "  • 'cardinality infinite sets'")

if __name__ == "__main__":
    print("Propositional connectives:", len(PROPOSITIONAL_LOGIC["Connectives"]))
    print("Rules of inference:", len(PROPOSITIONAL_LOGIC["Rules_of_Inference"]))
    print("Total fallacies:", sum(len(v) for v in FALLACIES.values()))
    print("Truth table P→Q:")
    for row in truth_table(["P","Q"], "(not P) or Q"):
        print(f"  {row}")
