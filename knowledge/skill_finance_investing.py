"""
skill_finance_investing.py
───────────────────────────
Deep finance and investing knowledge for your AI.
Covers: Personal finance, investing, accounting,
        financial markets, corporate finance, risk management.
Educational reference only — not financial advice.
No external dependencies.
"""

import math

# ═══════════════════════════════════════════════════
#  SECTION 1 — PERSONAL FINANCE
# ═══════════════════════════════════════════════════

PERSONAL_FINANCE = {
    "Budgeting_Methods": {
        "50_30_20":         "50% needs, 30% wants, 20% savings/debt.",
        "Zero_Based":       "Every pound assigned a job. Income - expenses = 0.",
        "Envelope":         "Cash in envelopes per category. Prevents overspending.",
        "Pay_Yourself_First":"Save before spending. Automate savings on payday.",
        "YNAB":             "You Need A Budget — give every dollar a job.",
    },
    "Emergency_Fund":       "3-6 months essential expenses. Liquid, accessible. High-interest savings.",
    "Debt_Payoff_Strategies": {
        "Avalanche":        "Pay highest interest rate first. Mathematically optimal.",
        "Snowball":         "Pay smallest balance first. Psychological wins. Dave Ramsey.",
        "Consolidation":    "Combine debts at lower rate. Simplifies payments.",
        "Balance_Transfer": "Move credit card debt to 0% offer. Mind the fee and end date.",
    },
    "Credit_Score_Factors": {
        "Payment_History":  "35% — most important. Pay on time, every time.",
        "Credit_Utilisation":"30% — keep below 30% of limit.",
        "Credit_History_Length":"15% — older accounts better.",
        "Credit_Mix":       "10% — variety of credit types.",
        "New_Credit":       "10% — hard inquiries lower score temporarily.",
    },
    "Insurance_Types": {
        "Life":             "Term (fixed period) or whole life. Protect dependants.",
        "Health":           "Cover medical costs. Premiums, deductibles, copays.",
        "Income_Protection":"Replace income if unable to work. 50-70% of salary.",
        "Critical_Illness": "Lump sum on diagnosis of specified serious illness.",
        "Buildings_Contents":"Home. Buildings (structure) + contents (possessions).",
        "Car":              "Third party (legal min), third party fire/theft, comprehensive.",
        "Travel":           "Medical, cancellation, luggage. Pre-existing conditions.",
    },
    "Retirement_Accounts": {
        "UK": {
            "ISA":          "Individual Savings Account. £20k/yr. Tax-free growth and withdrawals.",
            "Stocks_Shares_ISA":"Invest in equities. Long-term growth.",
            "Pension":      "Tax relief on contributions. Employer match — always take it.",
            "SIPP":         "Self-Invested Personal Pension. Control own investments.",
            "State_Pension": "35 qualifying NI years needed. Currently ~£203/week.",
        },
        "US": {
            "401k":         "Employer-sponsored. Pre-tax contributions. Match = free money.",
            "IRA":          "Individual Retirement Account. $7k/yr limit (2024).",
            "Roth_IRA":     "After-tax contributions. Tax-free growth and withdrawals.",
            "Roth_401k":    "After-tax 401k. No income limits.",
            "HSA":          "Health Savings Account. Triple tax advantage.",
        }
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 2 — INVESTING
# ═══════════════════════════════════════════════════

INVESTING = {
    "Asset_Classes": {
        "Equities":         "Shares of companies. Highest long-term returns. High volatility.",
        "Bonds":            "Debt instruments. Government or corporate. Lower risk/return than equities.",
        "Property":         "Real estate. Direct or REITs. Illiquid but inflation hedge.",
        "Commodities":      "Gold, oil, agricultural products. Inflation hedge. Volatile.",
        "Cash":             "Savings, money market. Safe but loses to inflation long-term.",
        "Alternatives":     "Hedge funds, PE, VC, infrastructure, art. Illiquid, complex.",
        "Crypto":           "Bitcoin, Ethereum. Very high volatility. Speculative. No intrinsic yield.",
    },
    "Investment_Vehicles": {
        "Individual_Stocks": "Direct company ownership. Higher risk, potential outperformance.",
        "ETF":              "Exchange-Traded Fund. Basket of securities. Low cost. Trades like stock.",
        "Index_Fund":       "Tracks market index (S&P 500). Passive. Very low fees.",
        "Mutual_Fund":      "Pooled investment. Active or passive. Higher fees than ETFs.",
        "REIT":             "Real Estate Investment Trust. Property income without direct ownership.",
        "Bonds_Direct":     "Buy government or corporate bonds directly.",
        "Options":          "Right to buy/sell at set price. Derivatives. Complex, risky.",
        "Futures":          "Obligation to buy/sell at set price/date. Commodities, indices.",
    },
    "Key_Principles": {
        "Compound_Interest": "Einstein's 8th wonder. Returns on returns. Time is the most powerful factor.",
        "Diversification":   "Don't put all eggs in one basket. Reduce unsystematic risk.",
        "Asset_Allocation":  "How to split between asset classes. Based on goals, time horizon, risk.",
        "Rebalancing":       "Restore target allocation periodically (annual or threshold-based).",
        "Cost_Matters":      "1% extra fee over 30 years removes ~26% of final portfolio.",
        "Time_in_Market":    "Beats timing the market for most investors.",
        "Dollar_Cost_Average":"Invest fixed amount regularly. Smooths out volatility.",
        "Tax_Efficiency":    "Use tax-advantaged accounts first. Consider tax-loss harvesting.",
    },
    "Valuation_Methods": {
        "PE_Ratio":          "Price / Earnings. Higher = more expensive relative to earnings.",
        "PB_Ratio":          "Price / Book Value. Compares market to accounting value.",
        "EV_EBITDA":         "Enterprise Value / EBITDA. Used for M&A comparisons.",
        "DCF":               "Discounted Cash Flow. Intrinsic value from future cash flows.",
        "Dividend_Yield":    "Annual dividend / Share price. Income focus metric.",
        "PEG_Ratio":         "PE / Earnings growth rate. Adjusts PE for growth.",
        "CAPE":              "Cyclically Adjusted PE (Shiller). Smooths 10-year earnings. Market valuation.",
    },
    "Market_Concepts": {
        "Bull_Market":       "Rising prices. Optimism. 20%+ rise from recent low.",
        "Bear_Market":       "Falling prices. Pessimism. 20%+ fall from recent high.",
        "Correction":        "10-20% fall. Common, healthy.",
        "Volatility":        "Degree of price fluctuation. VIX = fear index.",
        "Liquidity":         "Ease of converting asset to cash without moving price.",
        "Market_Cap":        "Share price × shares outstanding. Large, mid, small, micro cap.",
        "IPO":               "Initial Public Offering. First sale of shares to public.",
        "Market_Efficiency": "EMH — prices reflect all available information. Weak/semi-strong/strong.",
        "Short_Selling":     "Borrow and sell shares, hoping to buy back cheaper.",
        "Margin":            "Borrowing to invest. Amplifies gains AND losses.",
    },
    "Behavioural_Finance": {
        "Loss_Aversion":     "Losses hurt ~2× more than equivalent gains feel good. Kahneman.",
        "Overconfidence":    "Investors overestimate their ability to pick stocks/time market.",
        "Herd_Behaviour":    "Follow the crowd. Bubbles and crashes driven by this.",
        "Anchoring":         "Over-reliance on first price seen.",
        "Disposition_Effect":"Sell winners too early, hold losers too long.",
        "Recency_Bias":      "Overweight recent performance.",
        "Home_Bias":         "Over-invest in domestic market.",
        "Mental_Accounting": "Treat money differently based on source/purpose.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 3 — FINANCIAL MATHS
# ═══════════════════════════════════════════════════

def compound_interest(principal, rate, n, t):
    """A = P(1 + r/n)^(nt)"""
    return round(principal * (1 + rate/n) ** (n*t), 2)

def present_value(fv, rate, periods):
    """PV = FV / (1+r)^n"""
    return round(fv / (1+rate)**periods, 4)

def future_value(pv, rate, periods):
    """FV = PV × (1+r)^n"""
    return round(pv * (1+rate)**periods, 4)

def rule_of_72(rate_pct):
    """Approximate years to double at given annual return rate."""
    return round(72 / rate_pct, 1)

def cagr(start, end, years):
    """Compound Annual Growth Rate."""
    return round(((end/start)**(1/years) - 1) * 100, 4)

def sharpe_ratio(portfolio_return, risk_free_rate, std_dev):
    """Risk-adjusted return. Higher is better. >1 acceptable, >2 good."""
    return round((portfolio_return - risk_free_rate) / std_dev, 4)

def mortgage_monthly(principal, annual_rate, years):
    """Monthly mortgage payment."""
    r = annual_rate / 12
    n = years * 12
    if r == 0: return round(principal/n, 2)
    payment = principal * (r*(1+r)**n) / ((1+r)**n - 1)
    return {"monthly_payment": round(payment,2),
            "total_paid": round(payment*n,2),
            "total_interest": round(payment*n - principal,2)}

FINANCIAL_FORMULAS = {
    "Compound_Interest":    "A = P(1 + r/n)^(nt)",
    "Simple_Interest":      "A = P(1 + rt)",
    "Present_Value":        "PV = FV / (1+r)^n",
    "Future_Value":         "FV = PV × (1+r)^n",
    "NPV":                  "NPV = Σ[CFt / (1+r)^t] - Initial_Investment",
    "IRR":                  "Discount rate making NPV = 0. Use trial and error or Newton-Raphson.",
    "WACC":                 "Weighted Average Cost of Capital = E/(E+D)×Ke + D/(E+D)×Kd×(1-T)",
    "CAPM":                 "Expected return = Rf + β(Rm - Rf). Beta measures market sensitivity.",
    "Gordon_Growth":        "P = D1 / (Ke - g). Stock price from dividends.",
    "EPS":                  "Earnings Per Share = Net Income / Shares Outstanding",
    "ROE":                  "Return on Equity = Net Income / Shareholders' Equity",
    "ROA":                  "Return on Assets = Net Income / Total Assets",
    "Debt_to_Equity":       "D/E = Total Debt / Total Equity",
    "Current_Ratio":        "Current Assets / Current Liabilities. >1 = can cover short-term",
    "Quick_Ratio":          "(Current Assets - Inventory) / Current Liabilities",
}

# ═══════════════════════════════════════════════════
#  SECTION 4 — ACCOUNTING
# ═══════════════════════════════════════════════════

ACCOUNTING = {
    "Financial_Statements": {
        "Income_Statement": {
            "purpose":      "Profitability over a period.",
            "structure":    "Revenue - COGS = Gross Profit - Operating Expenses = EBIT - Interest - Tax = Net Income",
            "key_metrics":  ["Gross margin %","Operating margin %","Net margin %","EBITDA"],
        },
        "Balance_Sheet": {
            "purpose":      "Financial position at a point in time.",
            "equation":     "Assets = Liabilities + Equity",
            "Assets":       "Current (cash, receivables, inventory) + Non-current (PPE, intangibles).",
            "Liabilities":  "Current (payables, short-term debt) + Non-current (long-term debt).",
            "Equity":       "Share capital + retained earnings. What owners actually own.",
        },
        "Cash_Flow_Statement": {
            "purpose":      "Actual cash movements. Profit ≠ cash.",
            "sections": {
                "Operating":    "Cash from core business operations.",
                "Investing":    "Capex, acquisitions, asset sales.",
                "Financing":    "Debt, equity, dividends.",
            },
            "Free_Cash_Flow":"Operating Cash Flow - Capex. Real cash available.",
        }
    },
    "Accounting_Principles": {
        "Accruals":         "Record when earned/incurred, not when cash moves.",
        "Going_Concern":    "Assume business will continue operating.",
        "Consistency":      "Use same methods from period to period.",
        "Prudence":         "Recognise losses when probable, gains only when certain.",
        "Materiality":      "Disclose all information that could affect decisions.",
        "Substance_over_Form":"Economic reality over legal form.",
    },
    "Accounting_Standards": {
        "IFRS":             "International Financial Reporting Standards. 140+ countries.",
        "GAAP_US":          "Generally Accepted Accounting Principles. US-specific.",
        "Key_Differences":  "IFRS = principles-based. US GAAP = rules-based. Inventory (LIFO not allowed IFRS).",
    },
    "Tax_Concepts": {
        "Income_Tax":       "Tax on earnings. Progressive rates in most countries.",
        "Corporation_Tax":  "Tax on company profits. UK 25% (2023+).",
        "VAT_GST":          "Value Added Tax. UK 20% standard rate.",
        "Capital_Gains":    "Tax on profit from selling assets. Allowances may apply.",
        "Tax_Avoidance":    "Legal — using rules to minimise tax.",
        "Tax_Evasion":      "Illegal — hiding income or assets.",
        "Transfer_Pricing": "Transactions between related companies. Must be arm's-length.",
        "Double_Taxation":  "Treaties prevent same income taxed twice across borders.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 5 — FINANCIAL MARKETS
# ═══════════════════════════════════════════════════

FINANCIAL_MARKETS = {
    "Market_Types": {
        "Primary":          "New securities issued. IPOs, rights issues. Company receives money.",
        "Secondary":        "Existing securities traded. Stock exchanges. Company gets no money.",
        "Money_Market":     "Short-term debt (<1 year). T-bills, commercial paper.",
        "Capital_Market":   "Long-term securities. Stocks, bonds.",
        "Forex":            "Foreign exchange. Largest market. $7.5 trillion/day.",
        "Derivatives":      "Value derived from underlying. Options, futures, swaps.",
        "OTC":              "Over-the-counter. Bilateral agreements. Less regulated.",
    },
    "Stock_Exchanges": {
        "NYSE":             "New York Stock Exchange. Largest by market cap. ~$25T.",
        "NASDAQ":           "Tech-heavy. Electronic. Apple, Microsoft, Amazon.",
        "London_LSE":       "FTSE 100 and 250. Major European exchange.",
        "Tokyo_TSE":        "Largest in Asia.",
        "Shanghai_SSE":     "Largest in China.",
        "Euronext":         "Pan-European. Amsterdam, Paris, Brussels.",
        "Hong_Kong_HKEX":   "Gateway to Chinese markets.",
    },
    "Major_Indices": {
        "S&P_500":          "500 large US companies. Benchmark for US equities.",
        "Dow_Jones":        "30 large US companies. Price-weighted. Oldest.",
        "NASDAQ_100":       "100 largest NASDAQ non-financial companies.",
        "FTSE_100":         "100 largest UK listed companies.",
        "DAX":              "40 largest German companies.",
        "Nikkei_225":       "225 Japanese companies.",
        "MSCI_World":       "~1,500 companies across 23 developed markets.",
        "MSCI_EM":          "Emerging markets. ~1,400 companies.",
    },
    "Bond_Concepts": {
        "Yield":            "Return to investor. Inverse relationship with price.",
        "Duration":         "Sensitivity to interest rate changes. Higher duration = more sensitive.",
        "Credit_Rating":    "AAA → D. Investment grade (BBB- and above). High yield/junk below.",
        "Yield_Curve":      "Normal (upward sloping), inverted (recession predictor), flat.",
        "Spread":           "Yield over risk-free (government bond). Compensation for credit risk.",
        "Types":            {"Gilts":"UK government","Treasuries":"US government",
                             "Bunds":"German government","Corporate":"Company-issued",
                             "Municipal":"Local government (US tax-advantaged)"},
    },
    "Currency_Markets": {
        "Major_Pairs":      "EUR/USD, USD/JPY, GBP/USD, USD/CHF, AUD/USD.",
        "Pip":              "Smallest price move. 0.0001 for most pairs.",
        "Spread":           "Difference between bid and ask. Broker's profit.",
        "Carry_Trade":      "Borrow low-interest currency, invest in high-interest. Unwind risk.",
        "Purchasing_Power": "PPP — exchange rates should equalise price levels long-term.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 6 — RISK MANAGEMENT
# ═══════════════════════════════════════════════════

RISK_MANAGEMENT = {
    "Risk_Types": {
        "Market_Risk":      "Loss from market price movements. Equity, interest rate, FX, commodity.",
        "Credit_Risk":      "Counterparty defaults on obligation.",
        "Liquidity_Risk":   "Cannot meet obligations or liquidate positions without large loss.",
        "Operational_Risk": "Failure of processes, people, systems, or external events.",
        "Systemic_Risk":    "Collapse of entire system. 2008 financial crisis.",
        "Concentration":    "Too much exposure to one area.",
        "Inflation_Risk":   "Returns don't keep up with inflation.",
        "Currency_Risk":    "FX movements affect returns on foreign investments.",
    },
    "Risk_Measures": {
        "Standard_Deviation":"Volatility of returns.",
        "Beta":             "Market sensitivity. Beta 1 = moves with market. >1 more volatile.",
        "VaR":              "Value at Risk. Maximum expected loss at confidence level over period.",
        "CVaR":             "Conditional VaR / Expected Shortfall. Average loss beyond VaR.",
        "Sharpe_Ratio":     "(Return - Risk-free) / StdDev. Risk-adjusted return.",
        "Sortino_Ratio":    "(Return - Risk-free) / Downside StdDev. Only penalises downside.",
        "Max_Drawdown":     "Largest peak-to-trough decline. Measures worst case.",
        "Alpha":            "Excess return over benchmark. Measure of manager skill.",
    },
    "Hedging_Strategies": {
        "Diversification":  "Simplest hedge — not all eggs in one basket.",
        "Put_Options":      "Insurance against falling prices. Pay premium.",
        "Short_Selling":    "Profit from falling prices. Hedge long positions.",
        "Futures":          "Lock in future price. Used by producers/consumers of commodities.",
        "Currency_Hedge":   "Forward contracts or currency futures to lock exchange rates.",
        "Interest_Rate_Swap":"Exchange fixed for floating rate. Manage IR exposure.",
        "Gold":             "Traditional safe haven. Negative or low correlation to equities.",
        "Inverse_ETFs":     "Return inverse of index. Short exposure without short selling.",
    }
}

def run(query: str) -> str:
    import json, re
    q = query.lower()

    if "budget" in q or "personal finance" in q or "emergency fund" in q:
        if "budget" in q:
            return json.dumps(PERSONAL_FINANCE["Budgeting_Methods"], indent=2)
        if "debt" in q:
            return json.dumps(PERSONAL_FINANCE["Debt_Payoff_Strategies"], indent=2)
        if "credit score" in q:
            return json.dumps(PERSONAL_FINANCE["Credit_Score_Factors"], indent=2)
        if "pension" in q or "retirement" in q or "isa" in q or "401k" in q:
            return json.dumps(PERSONAL_FINANCE["Retirement_Accounts"], indent=2)
        return json.dumps(list(PERSONAL_FINANCE.keys()), indent=2)

    if "invest" in q or "stock" in q or "equity" in q or "portfolio" in q:
        if "asset class" in q:
            return json.dumps(INVESTING["Asset_Classes"], indent=2)
        if "principle" in q or "strategy" in q or "compound" in q:
            return json.dumps(INVESTING["Key_Principles"], indent=2)
        if "valuation" in q or "pe ratio" in q or "dcf" in q:
            return json.dumps(INVESTING["Valuation_Methods"], indent=2)
        if "behavioural" in q or "bias" in q or "psychology" in q:
            return json.dumps(INVESTING["Behavioural_Finance"], indent=2)
        if "bull" in q or "bear" in q or "market concept" in q:
            return json.dumps(INVESTING["Market_Concepts"], indent=2)
        if "vehicle" in q or "etf" in q or "index fund" in q:
            return json.dumps(INVESTING["Investment_Vehicles"], indent=2)
        return json.dumps(INVESTING["Key_Principles"], indent=2)

    if "compound interest" in q or "rule of 72" in q or "cagr" in q or "formula" in q:
        nums = re.findall(r"[\d.]+", q)
        if "rule of 72" in q and nums:
            years = rule_of_72(float(nums[0]))
            return f"At {nums[0]}% annual return, money doubles in ~{years} years (Rule of 72)."
        if "compound" in q and len(nums) >= 3:
            result = compound_interest(float(nums[0]), float(nums[1])/100, 12, float(nums[2]))
            return f"£{nums[0]} at {nums[1]}% for {nums[2]} years = £{result}"
        if "cagr" in q and len(nums) >= 3:
            return f"CAGR = {cagr(float(nums[0]), float(nums[1]), float(nums[2]))}%"
        return json.dumps(FINANCIAL_FORMULAS, indent=2)

    if "account" in q or "balance sheet" in q or "income statement" in q or "cash flow" in q:
        if "income" in q or "profit" in q:
            return json.dumps(ACCOUNTING["Financial_Statements"]["Income_Statement"], indent=2)
        if "balance sheet" in q:
            return json.dumps(ACCOUNTING["Financial_Statements"]["Balance_Sheet"], indent=2)
        if "cash flow" in q:
            return json.dumps(ACCOUNTING["Financial_Statements"]["Cash_Flow_Statement"], indent=2)
        if "tax" in q:
            return json.dumps(ACCOUNTING["Tax_Concepts"], indent=2)
        if "principle" in q:
            return json.dumps(ACCOUNTING["Accounting_Principles"], indent=2)
        return json.dumps(list(ACCOUNTING["Financial_Statements"].keys()), indent=2)

    if "market" in q or "exchange" in q or "index" in q or "bond" in q:
        if "index" in q or "s&p" in q or "ftse" in q:
            return json.dumps(FINANCIAL_MARKETS["Major_Indices"], indent=2)
        if "bond" in q or "yield" in q or "gilt" in q:
            return json.dumps(FINANCIAL_MARKETS["Bond_Concepts"], indent=2)
        if "exchange" in q or "nyse" in q or "nasdaq" in q:
            return json.dumps(FINANCIAL_MARKETS["Stock_Exchanges"], indent=2)
        if "currency" in q or "forex" in q or "fx" in q:
            return json.dumps(FINANCIAL_MARKETS["Currency_Markets"], indent=2)
        return json.dumps(FINANCIAL_MARKETS["Market_Types"], indent=2)

    if "risk" in q or "hedge" in q or "sharpe" in q or "volatility" in q:
        if "type" in q or "kinds" in q:
            return json.dumps(RISK_MANAGEMENT["Risk_Types"], indent=2)
        if "measure" in q or "metric" in q or "sharpe" in q or "var" in q:
            return json.dumps(RISK_MANAGEMENT["Risk_Measures"], indent=2)
        if "hedge" in q or "hedging" in q:
            return json.dumps(RISK_MANAGEMENT["Hedging_Strategies"], indent=2)
        return json.dumps(RISK_MANAGEMENT["Risk_Types"], indent=2)

    return ("Finance & investing knowledge ready (educational only — not financial advice). Try:\n"
            "  • 'budgeting methods personal finance'\n"
            "  • 'debt payoff strategies'\n"
            "  • 'credit score factors'\n"
            "  • 'pension retirement accounts'\n"
            "  • 'investment asset classes'\n"
            "  • 'investing key principles'\n"
            "  • 'stock valuation methods'\n"
            "  • 'behavioural finance biases'\n"
            "  • 'rule of 72 8' (calculate doubling time)\n"
            "  • 'compound interest 10000 7 20'\n"
            "  • 'income statement accounting'\n"
            "  • 'GDPR balance sheet accounting'\n"
            "  • 'tax concepts'\n"
            "  • 'major market indices'\n"
            "  • 'bond concepts yield'\n"
            "  • 'risk types'\n"
            "  • 'hedging strategies'")

if __name__ == "__main__":
    print("Budgeting methods:", list(PERSONAL_FINANCE["Budgeting_Methods"].keys()))
    print("Asset classes:", list(INVESTING["Asset_Classes"].keys()))
    print("Rule of 72 at 7%:", rule_of_72(7))
    print("£10k at 7% for 20 years:", compound_interest(10000, 0.07, 12, 20))
    print("Mortgage £200k 5% 25yr:", mortgage_monthly(200000, 0.05, 25))
