"""
skill_law_legal.py
───────────────────
Legal knowledge for educational purposes.
NOT legal advice — consult a qualified lawyer for specific situations.
Covers: Legal systems, contract law, human rights,
        intellectual property, criminal law, data protection.
No external dependencies.
"""

# ═══════════════════════════════════════════════════
#  SECTION 1 — LEGAL SYSTEMS
# ═══════════════════════════════════════════════════

LEGAL_SYSTEMS = {
    "Common_Law": {
        "description":  "Judge-made law through precedent (stare decisis). Cases build on prior decisions.",
        "countries":    "UK, USA, Australia, Canada, India, Nigeria, Kenya.",
        "key_features": ["Binding precedent (stare decisis)","Adversarial system",
                         "Jury trials common","Judges interpret statutes broadly"],
        "sources_of_law":["Legislation (statutes)","Case law (precedent)","Custom","EU law (UK pre-Brexit)"],
    },
    "Civil_Law": {
        "description":  "Codified statutes as primary source. Judges apply written codes.",
        "countries":    "France, Germany, Spain, Italy, Brazil, Japan, most of Europe.",
        "key_features": ["Written codes (e.g. Napoleonic Code)","Inquisitorial system",
                         "Judges play active investigative role","Less reliance on precedent"],
    },
    "Religious_Law": {
        "Sharia":       "Islamic law derived from Quran, Hadith, scholarly consensus. Applied in Saudi Arabia, Iran.",
        "Halakha":      "Jewish religious law. Governs personal status in Israel for Jewish citizens.",
        "Canon_Law":    "Catholic Church's internal legal system.",
    },
    "Mixed_Systems": "Many countries blend common and civil law. South Africa, Scotland, Louisiana.",
    "Court_Hierarchy_UK": {
        "Supreme_Court":    "Highest court. Final appeal. 12 justices.",
        "Court_of_Appeal":  "Reviews Crown Court and High Court decisions.",
        "High_Court":       "Major civil cases and judicial review.",
        "Crown_Court":      "Serious criminal cases. Jury trials.",
        "Magistrates_Court":"Minor criminal and civil matters. Most cases start here.",
        "Tribunals":        "Specialist disputes: employment, immigration, tax.",
    },
    "Court_Hierarchy_US": {
        "Supreme_Court":    "9 justices. Final word on federal and constitutional law.",
        "Courts_of_Appeal": "13 circuit courts. Review district court decisions.",
        "District_Courts":  "94 federal trial courts.",
        "State_Courts":     "Parallel system for state law. Most cases heard here.",
    },
    "International_Law": {
        "Sources":          ["Treaties (binding)","Customary international law","General principles",
                             "Judicial decisions (persuasive)","Academic writings"],
        "Key_Bodies":       ["International Court of Justice (ICJ)","International Criminal Court (ICC)",
                             "WTO Dispute Settlement","European Court of Human Rights",
                             "UN Security Council"],
        "Enforcement":      "No global police. Relies on state compliance, diplomatic pressure, sanctions.",
        "Jus_Cogens":       "Peremptory norms — prohibitions no state can derogate: genocide, slavery, torture.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 2 — CONTRACT LAW
# ═══════════════════════════════════════════════════

CONTRACT_LAW = {
    "Formation_Elements": {
        "Offer":            "Clear proposal to contract on defined terms.",
        "Acceptance":       "Unequivocal agreement to all terms of offer. Mirror image rule.",
        "Consideration":    "Something of value exchanged by both parties. Must be real, not past.",
        "Intention":        "Presumed in commercial contexts. NOT presumed in domestic/social.",
        "Capacity":         "Both parties must have legal capacity (adult, sound mind).",
        "Certainty":        "Terms must be sufficiently certain to be enforceable.",
    },
    "Vitiating_Factors": {
        "Misrepresentation":"False statement of fact inducing contract. Fraudulent/negligent/innocent.",
        "Mistake":          "Common/mutual/unilateral. Voids or voids contract.",
        "Duress":           "Illegitimate pressure. Voidable.",
        "Undue_Influence":  "Abuse of trust/confidence relationship. Voidable.",
        "Illegality":       "Void if purpose or formation contrary to law.",
        "Incapacity":       "Minors, mental incapacity — contract voidable or void.",
    },
    "Terms": {
        "Conditions":       "Core terms. Breach allows repudiation + damages.",
        "Warranties":       "Less important terms. Breach gives damages only.",
        "Innominate":       "Classified by consequences of breach. Hong Kong Fir test.",
        "Express":          "Explicitly stated in contract.",
        "Implied":          "By statute, custom, or court (business efficacy / officious bystander test).",
        "Exclusion_Clauses":"Must be incorporated, cover the breach, pass UCTA/CRA fairness tests.",
    },
    "Breach_and_Remedies": {
        "Breach":           "Failure to perform contractual obligation.",
        "Anticipatory":     "Clear indication will not perform before time due.",
        "Damages": {
            "Expectation":  "Put in position as if contract performed.",
            "Reliance":     "Reimburse wasted expenditure.",
            "Remoteness":   "Hadley v Baxendale — reasonably foreseeable or in contemplation.",
            "Mitigation":   "Claimant must take reasonable steps to reduce loss.",
            "Penalty":      "Unenforceable if out of all proportion. Legitimate interest test.",
        },
        "Equitable_Remedies":{
            "Specific_Performance":"Order to perform. Only where damages inadequate.",
            "Injunction":   "Order to do or not do something.",
            "Rescission":   "Unwind contract. Return to pre-contract position.",
            "Rectification":"Correct written document not reflecting true agreement.",
        }
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 3 — HUMAN RIGHTS
# ═══════════════════════════════════════════════════

HUMAN_RIGHTS = {
    "UDHR_Key_Articles": {
        "Art_1":  "All human beings born free and equal in dignity and rights.",
        "Art_2":  "Rights without distinction of any kind.",
        "Art_3":  "Right to life, liberty, and security.",
        "Art_4":  "No slavery or servitude.",
        "Art_5":  "No torture or cruel, inhuman, or degrading treatment.",
        "Art_9":  "No arbitrary arrest, detention, or exile.",
        "Art_10": "Right to fair and public hearing.",
        "Art_12": "No arbitrary interference with privacy, family, home, correspondence.",
        "Art_18": "Freedom of thought, conscience, and religion.",
        "Art_19": "Freedom of opinion and expression.",
        "Art_20": "Freedom of peaceful assembly and association.",
        "Art_23": "Right to work, free choice of employment, just conditions.",
        "Art_25": "Right to adequate standard of living including health and wellbeing.",
        "Art_26": "Right to education.",
    },
    "ECHR_Rights": {
        "Art_2":  "Right to life.",
        "Art_3":  "Prohibition of torture.",
        "Art_4":  "Prohibition of slavery.",
        "Art_5":  "Right to liberty and security.",
        "Art_6":  "Right to a fair trial.",
        "Art_7":  "No punishment without law.",
        "Art_8":  "Right to private and family life.",
        "Art_9":  "Freedom of thought, conscience, religion.",
        "Art_10": "Freedom of expression.",
        "Art_11": "Freedom of assembly and association.",
        "Art_14": "Prohibition of discrimination.",
        "Protocol_1_Art_1":"Protection of property.",
        "Protocol_1_Art_2":"Right to education.",
    },
    "Rights_Classification": {
        "Absolute":     "Cannot be limited under any circumstances. Art 3 ECHR (no torture).",
        "Limited":      "Can be restricted in defined circumstances. Art 5 (detention).",
        "Qualified":    "Can be balanced against other interests. Arts 8-11 ECHR. PANEL test.",
    },
    "PANEL_Test": {
        "Prescribed_by_law":    "Restriction must have legal basis.",
        "Aim":                  "Must pursue legitimate aim (national security, public safety etc).",
        "Necessary":            "Must be necessary in a democratic society.",
        "Exceeds_not":          "Must not exceed what is strictly necessary.",
        "Lawful":               "Process must be lawful.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 4 — INTELLECTUAL PROPERTY
# ═══════════════════════════════════════════════════

INTELLECTUAL_PROPERTY = {
    "Copyright": {
        "definition":   "Protects original creative works. Automatic on creation.",
        "duration":     "Life + 70 years (EU/UK/US). 70 years from creation for anonymous/corporate.",
        "covers":       ["Literary works","Music (composition + recording separate rights)",
                         "Films","Artwork","Software","Databases"],
        "rights":       ["Reproduction","Distribution","Public performance","Adaptation","Broadcasting"],
        "exceptions":   ["Fair use (US)","Fair dealing (UK) — criticism, news, private study","Parody"],
        "moral_rights": "Attribution and integrity rights. Cannot be sold. Berne Convention.",
    },
    "Patents": {
        "definition":   "Exclusive right to exploit invention. Must be novel, inventive, applicable.",
        "duration":     "20 years from filing. Cannot be renewed.",
        "requirements": ["Novel (not prior art)","Inventive step (non-obvious)","Industrial application"],
        "not_patentable":["Mathematical methods","Mental acts","Computer programs as such (EU)",
                          "Natural phenomena","Medical treatments"],
        "filing":       "National (UKIPO, USPTO) or international (PCT via WIPO).",
        "patent_troll": "Entity holding patents purely to litigate, not practise.",
    },
    "Trade_Marks": {
        "definition":   "Sign distinguishing goods/services of one business from another.",
        "duration":     "Renewable indefinitely every 10 years if in use.",
        "types":        ["Word marks","Logo/device marks","Shape marks","Colour marks","Sound marks"],
        "requirements": ["Distinctive","Not descriptive","Not deceptive","Not contrary to public policy"],
        "infringement": "Use of identical/similar sign for identical/similar goods — likelihood of confusion.",
        "famous_marks": "Strong protection even for dissimilar goods (dilution).",
    },
    "Trade_Secrets": {
        "definition":   "Confidential business information providing competitive advantage.",
        "protection":   "Contractual (NDAs) + common law duty of confidence.",
        "requirements": "Must be confidential, have commercial value, protected by reasonable steps.",
        "examples":     ["Coca-Cola formula","KFC spice blend","Google algorithm"],
        "vs_patents":   "No time limit. No disclosure. Risk of independent discovery.",
    },
    "Design_Rights": {
        "Registered":   "Protects visual appearance. 5 years renewable to 25 years (UK).",
        "Unregistered": "Automatic. Shorter protection. Surface decoration.",
        "EU_Design":    "Community Registered/Unregistered Design.",
    },
    "Open_Source_Licences": {
        "MIT":          "Very permissive. Use, modify, distribute. Keep copyright notice.",
        "Apache_2":     "Permissive. Patent grant. Attribution required.",
        "GPL_v3":       "Copyleft. Derivatives must also be GPL. Share-alike.",
        "LGPL":         "Weaker copyleft. Allows linking from proprietary software.",
        "BSD_2_3":      "Permissive. Minimal conditions.",
        "Creative_Commons":{
            "CC0":      "Public domain — no restrictions.",
            "CC_BY":    "Attribution required.",
            "CC_BY_SA": "Attribution + share-alike.",
            "CC_BY_NC": "Attribution + non-commercial.",
            "CC_BY_ND": "Attribution + no derivatives.",
        }
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 5 — CRIMINAL LAW
# ═══════════════════════════════════════════════════

CRIMINAL_LAW = {
    "Elements_of_Crime": {
        "Actus_Reus":       "The guilty act — physical element of the crime.",
        "Mens_Rea":         "The guilty mind — mental element required.",
        "Concurrence":      "AR and MR must coincide.",
        "Causation":        "AR must cause the result (but-for test + legal causation).",
        "Mens_Rea_Types": {
            "Intention":    "Desire to bring about the consequence.",
            "Recklessness": "Awareness of unjustified risk but proceeding anyway.",
            "Negligence":   "Falling below standard of reasonable person.",
            "Strict_Liability":"No MR required. Usually regulatory offences.",
        }
    },
    "Defences": {
        "Intoxication":     "Voluntary usually no defence. Involuntary can be.",
        "Insanity":         "M'Naghten rules — disease of mind, defect of reason, not knowing nature or wrong.",
        "Self_Defence":     "Reasonable force in defence of self, others, property. Proportionate.",
        "Necessity":        "Choosing lesser evil. Narrow defence.",
        "Duress":           "Threats of death/serious injury compelling crime. Not available for murder.",
        "Consent":          "Valid consent can negate liability (assault in surgery, sport).",
        "Automatism":       "No voluntary act — no actus reus.",
        "Diminished_Responsibility":"Partial defence to murder. Abnormality of mental functioning.",
    },
    "Criminal_Process": {
        "Arrest":           "Reasonable suspicion + necessity test. Right to silence. Caution.",
        "Charge":           "Formal allegation. Crown Prosecution Service (UK) decides.",
        "Bail":             "Released pending trial. Conditions may apply.",
        "Summary":          "Magistrates Court. Minor offences. No jury.",
        "Indictable":       "Crown Court. Serious offences. Jury of 12.",
        "Standard_of_Proof":"Beyond reasonable doubt (criminal). Balance of probabilities (civil).",
        "Burden_of_Proof":  "Prosecution bears burden. Defendant presumed innocent.",
        "Sentencing": {
            "Custodial":    "Prison. Immediate or suspended.",
            "Community":    "Community service, supervision, rehabilitation.",
            "Fines":        "Proportionate to income in many jurisdictions.",
            "Discharge":    "Absolute or conditional. Minor offences.",
        }
    },
    "Cybercrime_Laws": {
        "UK_Computer_Misuse_Act_1990": {
            "S1": "Unauthorised access to computer material. Up to 2 years.",
            "S2": "Unauthorised access with intent to commit further offence. Up to 5 years.",
            "S3": "Unauthorised acts impairing operation. Up to 10 years.",
            "S3A":"Making, supplying tools for S1-S3 offences. Up to 2 years.",
        },
        "US_CFAA":          "Computer Fraud and Abuse Act. Federal. Broad scope. Criticised as overbroad.",
        "GDPR_Enforcement": "ICO fines up to €20M or 4% global turnover for serious breaches.",
        "Note":             "Cybercrime laws vary by jurisdiction. Always check local law.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 6 — DATA PROTECTION LAW
# ═══════════════════════════════════════════════════

DATA_PROTECTION = {
    "GDPR_Principles": {
        "Lawfulness_Fairness_Transparency": "Must have legal basis. Must be transparent.",
        "Purpose_Limitation":    "Collected for specified, explicit, legitimate purposes.",
        "Data_Minimisation":     "Adequate, relevant, and limited to what is necessary.",
        "Accuracy":              "Kept accurate and up to date.",
        "Storage_Limitation":    "Not kept longer than necessary.",
        "Integrity_Confidentiality":"Appropriate security measures.",
        "Accountability":        "Controller responsible for and demonstrates compliance.",
    },
    "Lawful_Bases": {
        "Consent":          "Freely given, specific, informed, unambiguous. Easy to withdraw.",
        "Contract":         "Necessary for performance of contract with data subject.",
        "Legal_Obligation": "Compliance with legal requirement.",
        "Vital_Interests":  "Protect life.",
        "Public_Task":      "Performance of task in public interest.",
        "Legitimate_Interests":"Balancing test. Must not override individual rights.",
    },
    "Individual_Rights": {
        "Right_to_Information":"Clear privacy notice at collection.",
        "Right_of_Access":  "SAR — receive copy of personal data within 1 month.",
        "Right_to_Rectification":"Correct inaccurate data.",
        "Right_to_Erasure": "'Right to be forgotten'. Not absolute.",
        "Right_to_Restrict":"Limit processing in certain circumstances.",
        "Right_to_Portability":"Receive data in machine-readable format.",
        "Right_to_Object":  "Object to processing based on legitimate interests or direct marketing.",
        "Rights_re_Automated":"Not subject to solely automated significant decisions.",
    },
    "Key_Obligations": {
        "Privacy_by_Design":"Build data protection in from the start.",
        "DPO":              "Data Protection Officer — required for large-scale processing.",
        "DPIA":             "Data Protection Impact Assessment for high-risk processing.",
        "Breach_Notification":"72 hours to supervisory authority. Without undue delay to individuals if high risk.",
        "Data_Transfers":   "Outside EEA only with adequate protections (adequacy, SCCs, BCRs).",
        "Records":          "Maintain records of processing activities (Art 30).",
    },
    "Fines": {
        "Lower_Tier":       "Up to €10M or 2% global turnover — procedural breaches.",
        "Upper_Tier":       "Up to €20M or 4% global turnover — principles, rights, transfers.",
        "Notable_Fines":    ["Amazon €746M (2021)","Meta €1.2B (2023)","Google €50M (2019 France)"],
    }
}

def run(query: str) -> str:
    import json
    q = query.lower()

    if "legal system" in q or "common law" in q or "civil law" in q or "court" in q:
        if "international" in q:
            return json.dumps(LEGAL_SYSTEMS["International_Law"], indent=2)
        if "court" in q and "uk" in q:
            return json.dumps(LEGAL_SYSTEMS["Court_Hierarchy_UK"], indent=2)
        if "court" in q and "us" in q:
            return json.dumps(LEGAL_SYSTEMS["Court_Hierarchy_US"], indent=2)
        return json.dumps({k: LEGAL_SYSTEMS[k].get("description","") if isinstance(LEGAL_SYSTEMS[k],dict) else LEGAL_SYSTEMS[k]
                           for k in ["Common_Law","Civil_Law","Mixed_Systems"]}, indent=2)

    if "contract" in q:
        if "formation" in q or "element" in q or "offer" in q or "acceptance" in q:
            return json.dumps(CONTRACT_LAW["Formation_Elements"], indent=2)
        if "breach" in q or "remedies" in q or "damages" in q:
            return json.dumps(CONTRACT_LAW["Breach_and_Remedies"]["Damages"], indent=2)
        if "vitiating" in q or "void" in q or "misrepresentation" in q:
            return json.dumps(CONTRACT_LAW["Vitiating_Factors"], indent=2)
        return json.dumps(list(CONTRACT_LAW.keys()), indent=2)

    if "human right" in q or "echr" in q or "udhr" in q:
        if "echr" in q or "european" in q:
            return json.dumps(HUMAN_RIGHTS["ECHR_Rights"], indent=2)
        if "absolute" in q or "qualified" in q or "limited" in q:
            return json.dumps(HUMAN_RIGHTS["Rights_Classification"], indent=2)
        return json.dumps(HUMAN_RIGHTS["UDHR_Key_Articles"], indent=2)

    if "intellectual property" in q or "copyright" in q or "patent" in q or "trademark" in q:
        if "copyright" in q:
            return json.dumps(INTELLECTUAL_PROPERTY["Copyright"], indent=2)
        if "patent" in q:
            return json.dumps(INTELLECTUAL_PROPERTY["Patents"], indent=2)
        if "trademark" in q or "trade mark" in q:
            return json.dumps(INTELLECTUAL_PROPERTY["Trade_Marks"], indent=2)
        if "open source" in q or "licence" in q or "license" in q:
            return json.dumps(INTELLECTUAL_PROPERTY["Open_Source_Licences"], indent=2)
        if "trade secret" in q:
            return json.dumps(INTELLECTUAL_PROPERTY["Trade_Secrets"], indent=2)
        return json.dumps(list(INTELLECTUAL_PROPERTY.keys()), indent=2)

    if "criminal" in q or "crime" in q or "mens rea" in q or "actus" in q:
        if "element" in q or "mens rea" in q or "actus" in q:
            return json.dumps(CRIMINAL_LAW["Elements_of_Crime"], indent=2)
        if "defence" in q or "defense" in q:
            return json.dumps(CRIMINAL_LAW["Defences"], indent=2)
        if "cybercrime" in q or "computer misuse" in q:
            return json.dumps(CRIMINAL_LAW["Cybercrime_Laws"], indent=2)
        if "sentence" in q or "sentencing" in q:
            return json.dumps(CRIMINAL_LAW["Criminal_Process"]["Sentencing"], indent=2)
        return json.dumps(list(CRIMINAL_LAW.keys()), indent=2)

    if "gdpr" in q or "data protection" in q or "privacy law" in q:
        if "principle" in q:
            return json.dumps(DATA_PROTECTION["GDPR_Principles"], indent=2)
        if "right" in q or "access" in q or "erasure" in q:
            return json.dumps(DATA_PROTECTION["Individual_Rights"], indent=2)
        if "lawful" in q or "basis" in q or "consent" in q:
            return json.dumps(DATA_PROTECTION["Lawful_Bases"], indent=2)
        if "fine" in q or "penalt" in q:
            return json.dumps(DATA_PROTECTION["Fines"], indent=2)
        if "obligation" in q or "dpo" in q or "dpia" in q:
            return json.dumps(DATA_PROTECTION["Key_Obligations"], indent=2)
        return json.dumps(DATA_PROTECTION["GDPR_Principles"], indent=2)

    return ("Law & legal knowledge ready (educational only — not legal advice). Try:\n"
            "  • 'common law vs civil law legal systems'\n"
            "  • 'UK court hierarchy'\n"
            "  • 'international law'\n"
            "  • 'contract formation elements'\n"
            "  • 'contract breach and damages'\n"
            "  • 'ECHR human rights'\n"
            "  • 'copyright intellectual property'\n"
            "  • 'patent requirements'\n"
            "  • 'open source licences'\n"
            "  • 'criminal law elements'\n"
            "  • 'cybercrime computer misuse act'\n"
            "  • 'GDPR principles'\n"
            "  • 'GDPR individual rights'\n"
            "  • 'GDPR fines'")

if __name__ == "__main__":
    print("Legal systems:", list(LEGAL_SYSTEMS.keys()))
    print("IP types:", list(INTELLECTUAL_PROPERTY.keys()))
    print("GDPR principles:", len(DATA_PROTECTION["GDPR_Principles"]))
