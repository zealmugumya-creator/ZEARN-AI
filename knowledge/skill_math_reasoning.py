"""
skill_math_reasoning.py  (ENRICHED v2)
───────────────────────────────────────
Deep mathematics knowledge for your AI:
- Safe expression evaluator
- Number theory (primes, factors, modular arithmetic)
- Geometry (2D, 3D, trigonometry)
- Linear algebra (vectors, matrices, determinants)
- Calculus concepts
- Probability & statistics
- Logic & boolean algebra
- Unit conversion (length, weight, temp, data, time, speed)
- Financial mathematics
- Combinatorics
No external dependencies required.
"""

import math, re, operator, itertools
from functools import reduce

# ═══════════════════════════════════════════════════
#  SECTION 1 — SAFE EVALUATOR
# ═══════════════════════════════════════════════════

SAFE_FUNCTIONS = {
    "abs": abs, "round": round, "min": min, "max": max,
    "sum": sum, "pow": pow, "sqrt": math.sqrt,
    "sin": math.sin,   "cos": math.cos,   "tan": math.tan,
    "asin": math.asin, "acos": math.acos, "atan": math.atan,
    "atan2": math.atan2, "sinh": math.sinh, "cosh": math.cosh,
    "log": math.log, "log2": math.log2, "log10": math.log10,
    "exp": math.exp, "floor": math.floor, "ceil": math.ceil,
    "pi": math.pi, "e": math.e, "tau": math.tau, "inf": math.inf,
    "factorial": math.factorial, "gcd": math.gcd,
    "radians": math.radians, "degrees": math.degrees,
    "hypot": math.hypot, "comb": math.comb, "perm": math.perm,
    "isnan": math.isnan, "isinf": math.isinf,
    "copysign": math.copysign, "fmod": math.fmod,
}

def calculate(expression: str) -> dict:
    """
    Safely evaluate a mathematical expression.
    Examples:
        calculate("2**10")           → 1024
        calculate("sqrt(144)")       → 12.0
        calculate("sin(pi/2)")       → 1.0
        calculate("comb(10,3)")      → 120
        calculate("log(1000,10)")    → 3.0
    """
    expression = expression.strip()
    banned = ["import","exec","eval","open","__","os","sys",
              "subprocess","compile","globals","locals","getattr"]
    for b in banned:
        if b in expression.lower():
            return {"error": f"Banned term: '{b}'"}
    try:
        result = eval(expression.replace("^","**"),
                      {"__builtins__": {}}, SAFE_FUNCTIONS)
        if isinstance(result, float):
            result = round(result, 10)
        return {"expression": expression, "result": result}
    except ZeroDivisionError:
        return {"error": "Division by zero."}
    except Exception as e:
        return {"error": str(e)}


# ═══════════════════════════════════════════════════
#  SECTION 2 — NUMBER THEORY
# ═══════════════════════════════════════════════════

def is_prime(n: int) -> bool:
    if n < 2: return False
    if n == 2: return True
    if n % 2 == 0: return False
    for i in range(3, int(math.sqrt(n)) + 1, 2):
        if n % i == 0: return False
    return True

def primes_up_to(n: int) -> list:
    """Sieve of Eratosthenes."""
    if n < 2: return []
    sieve = bytearray([1]) * (n + 1)
    sieve[0] = sieve[1] = 0
    for i in range(2, int(n**0.5) + 1):
        if sieve[i]:
            sieve[i*i::i] = bytearray(len(sieve[i*i::i]))
    return [i for i, v in enumerate(sieve) if v]

def prime_factors(n: int) -> list:
    factors, d = [], 2
    while d * d <= n:
        while n % d == 0:
            factors.append(d); n //= d
        d += 1
    if n > 1: factors.append(n)
    return factors

def lcm(a: int, b: int) -> int:
    return abs(a * b) // math.gcd(a, b)

def lcm_multiple(*nums) -> int:
    return reduce(lcm, nums)

def fibonacci(n: int) -> list:
    if n <= 0: return []
    if n == 1: return [0]
    seq = [0, 1]
    for _ in range(2, n):
        seq.append(seq[-1] + seq[-2])
    return seq

def is_perfect(n: int) -> bool:
    """A perfect number equals the sum of its proper divisors. e.g. 6=1+2+3."""
    if n < 2: return False
    return sum(i for i in range(1, n) if n % i == 0) == n

def totient(n: int) -> int:
    """Euler's totient — count of integers coprime to n."""
    result = n
    p = 2
    temp = n
    while p * p <= temp:
        if temp % p == 0:
            while temp % p == 0: temp //= p
            result -= result // p
        p += 1
    if temp > 1: result -= result // temp
    return result

def modular_exponentiation(base: int, exp: int, mod: int) -> int:
    """Fast modular exponentiation: base^exp % mod"""
    return pow(base, exp, mod)

def extended_gcd(a: int, b: int) -> tuple:
    """Returns (gcd, x, y) such that a*x + b*y = gcd(a,b)"""
    if a == 0: return b, 0, 1
    g, x, y = extended_gcd(b % a, a)
    return g, y - (b // a) * x, x

def number_info(n: int) -> dict:
    return {
        "value":         n,
        "is_prime":      is_prime(n),
        "is_even":       n % 2 == 0,
        "is_perfect_sq": math.isqrt(n) ** 2 == n,
        "is_perfect":    is_perfect(n),
        "prime_factors": prime_factors(n),
        "divisors":      [i for i in range(1, n+1) if n % i == 0],
        "euler_totient": totient(n),
        "digits":        len(str(abs(n))),
        "digit_sum":     sum(int(d) for d in str(abs(n))),
        "binary":        bin(n),
        "hex":           hex(n),
        "octal":         oct(n),
    }


# ═══════════════════════════════════════════════════
#  SECTION 3 — GEOMETRY (2D & 3D)
# ═══════════════════════════════════════════════════

def circle(radius: float) -> dict:
    return {
        "radius":        radius,
        "diameter":      2 * radius,
        "circumference": round(2 * math.pi * radius, 8),
        "area":          round(math.pi * radius ** 2, 8),
    }

def ellipse(a: float, b: float) -> dict:
    """Semi-major axis a, semi-minor axis b."""
    return {
        "area":          round(math.pi * a * b, 8),
        "perimeter_approx": round(math.pi * (3*(a+b) - math.sqrt((3*a+b)*(a+3*b))), 8),
    }

def rectangle(w: float, h: float) -> dict:
    return {"width": w, "height": h, "area": w*h,
            "perimeter": 2*(w+h), "diagonal": round(math.hypot(w,h), 8)}

def triangle(a: float, b: float, c: float) -> dict:
    if a+b <= c or a+c <= b or b+c <= a:
        return {"error": "Invalid triangle sides."}
    s    = (a+b+c) / 2
    area = math.sqrt(s*(s-a)*(s-b)*(s-c))
    A    = round(math.degrees(math.acos((b**2+c**2-a**2)/(2*b*c))), 6)
    B    = round(math.degrees(math.acos((a**2+c**2-b**2)/(2*a*c))), 6)
    C    = round(180 - A - B, 6)
    return {
        "sides": (a,b,c), "perimeter": a+b+c,
        "area": round(area, 8), "angles_deg": {"A":A,"B":B,"C":C},
        "type": ("equilateral" if a==b==c else
                 "isosceles"   if (a==b or b==c or a==c) else "scalene"),
        "is_right": any(round(x,4)==90 for x in [A,B,C])
    }

def regular_polygon(n: int, side: float) -> dict:
    """Regular polygon with n sides of given length."""
    apothem  = side / (2 * math.tan(math.pi / n))
    area     = (n * side * apothem) / 2
    interior = (n - 2) * 180 / n
    return {
        "sides": n, "side_length": side,
        "perimeter": n * side,
        "area": round(area, 8),
        "interior_angle_deg": round(interior, 4),
        "apothem": round(apothem, 8),
    }

def sphere(r: float) -> dict:
    return {"radius": r,
            "surface_area": round(4*math.pi*r**2, 8),
            "volume": round((4/3)*math.pi*r**3, 8)}

def cylinder(r: float, h: float) -> dict:
    return {"radius": r, "height": h,
            "lateral_area": round(2*math.pi*r*h, 8),
            "base_area":    round(math.pi*r**2, 8),
            "total_area":   round(2*math.pi*r*(r+h), 8),
            "volume":       round(math.pi*r**2*h, 8)}

def cone(r: float, h: float) -> dict:
    slant = math.sqrt(r**2 + h**2)
    return {"radius": r, "height": h,
            "slant_height": round(slant, 8),
            "lateral_area": round(math.pi*r*slant, 8),
            "total_area":   round(math.pi*r*(r+slant), 8),
            "volume":       round((1/3)*math.pi*r**2*h, 8)}

def cuboid(l: float, w: float, h: float) -> dict:
    return {"length": l, "width": w, "height": h,
            "surface_area": round(2*(l*w + l*h + w*h), 8),
            "volume": round(l*w*h, 8),
            "diagonal": round(math.sqrt(l**2+w**2+h**2), 8)}

def distance_2d(x1,y1,x2,y2) -> float:
    return round(math.hypot(x2-x1, y2-y1), 8)

def distance_3d(x1,y1,z1,x2,y2,z2) -> float:
    return round(math.sqrt((x2-x1)**2+(y2-y1)**2+(z2-z1)**2), 8)

def midpoint_2d(x1,y1,x2,y2) -> tuple:
    return ((x1+x2)/2, (y1+y2)/2)

def slope(x1,y1,x2,y2) -> float:
    if x2-x1 == 0: return float('inf')
    return round((y2-y1)/(x2-x1), 8)


# ═══════════════════════════════════════════════════
#  SECTION 4 — VECTORS & LINEAR ALGEBRA
# ═══════════════════════════════════════════════════

def vector_add(a: list, b: list) -> list:
    return [x+y for x,y in zip(a,b)]

def vector_sub(a: list, b: list) -> list:
    return [x-y for x,y in zip(a,b)]

def vector_scale(v: list, s: float) -> list:
    return [x*s for x in v]

def dot_product(a: list, b: list) -> float:
    return round(sum(x*y for x,y in zip(a,b)), 10)

def cross_product_3d(a: list, b: list) -> list:
    return [a[1]*b[2]-a[2]*b[1],
            a[2]*b[0]-a[0]*b[2],
            a[0]*b[1]-a[1]*b[0]]

def vector_magnitude(v: list) -> float:
    return round(math.sqrt(sum(x**2 for x in v)), 10)

def vector_normalize(v: list) -> list:
    mag = vector_magnitude(v)
    if mag == 0: return v
    return [round(x/mag, 10) for x in v]

def vector_angle(a: list, b: list) -> float:
    """Angle between two vectors in degrees."""
    d = dot_product(a,b)
    m = vector_magnitude(a) * vector_magnitude(b)
    if m == 0: return 0.0
    return round(math.degrees(math.acos(max(-1, min(1, d/m)))), 6)

def matrix_add(A, B):
    return [[A[i][j]+B[i][j] for j in range(len(A[0]))] for i in range(len(A))]

def matrix_multiply(A, B):
    rows_A, cols_A, cols_B = len(A), len(A[0]), len(B[0])
    return [[sum(A[i][k]*B[k][j] for k in range(cols_A))
             for j in range(cols_B)] for i in range(rows_A)]

def matrix_transpose(A):
    return [[A[j][i] for j in range(len(A))] for i in range(len(A[0]))]

def matrix_determinant_2x2(A) -> float:
    return A[0][0]*A[1][1] - A[0][1]*A[1][0]

def matrix_determinant_3x3(A) -> float:
    a,b,c = A[0]; d,e,f = A[1]; g,h,i = A[2]
    return a*(e*i-f*h) - b*(d*i-f*g) + c*(d*h-e*g)

def matrix_identity(n: int) -> list:
    return [[1 if i==j else 0 for j in range(n)] for i in range(n)]

def matrix_scalar_multiply(A, s):
    return [[A[i][j]*s for j in range(len(A[0]))] for i in range(len(A))]


# ═══════════════════════════════════════════════════
#  SECTION 5 — STATISTICS & PROBABILITY
# ═══════════════════════════════════════════════════

def mean(data: list) -> float:
    return sum(data)/len(data) if data else 0.0

def median(data: list) -> float:
    s = sorted(data); n = len(s)
    if n == 0: return 0.0
    return s[n//2] if n%2 else (s[n//2-1]+s[n//2])/2

def mode(data: list) -> list:
    freq = {}
    for x in data: freq[x] = freq.get(x,0)+1
    max_freq = max(freq.values())
    return [k for k,v in freq.items() if v == max_freq]

def variance(data: list, population: bool = False) -> float:
    if len(data) < 2: return 0.0
    m = mean(data)
    denom = len(data) if population else len(data)-1
    return sum((x-m)**2 for x in data) / denom

def std_dev(data: list, population: bool = False) -> float:
    return math.sqrt(variance(data, population))

def percentile(data: list, p: float) -> float:
    s = sorted(data)
    idx = (p/100) * (len(s)-1)
    lo, hi = int(idx), min(int(idx)+1, len(s)-1)
    return s[lo] + (idx-lo)*(s[hi]-s[lo])

def describe(data: list) -> dict:
    if not data: return {"error": "Empty dataset"}
    s = sorted(data)
    n = len(s)
    q1 = percentile(data, 25)
    q3 = percentile(data, 75)
    iqr = q3 - q1
    return {
        "count":   n,
        "min":     min(data), "max": max(data),
        "mean":    round(mean(data), 6),
        "median":  round(median(data), 6),
        "mode":    mode(data),
        "std_dev": round(std_dev(data), 6),
        "variance":round(variance(data), 6),
        "q1":      round(q1, 6), "q3": round(q3, 6),
        "iqr":     round(iqr, 6),
        "range":   max(data)-min(data),
        "skewness":round(3*(mean(data)-median(data))/std_dev(data) if std_dev(data) else 0, 4),
    }

def correlation(x: list, y: list) -> float:
    """Pearson correlation coefficient."""
    if len(x) != len(y) or len(x) < 2: return 0.0
    mx, my = mean(x), mean(y)
    num  = sum((xi-mx)*(yi-my) for xi,yi in zip(x,y))
    denom= math.sqrt(sum((xi-mx)**2 for xi in x)*sum((yi-my)**2 for yi in y))
    return round(num/denom, 8) if denom else 0.0

def linear_regression(x: list, y: list) -> dict:
    """Simple linear regression y = mx + b"""
    n = len(x); mx = mean(x); my = mean(y)
    m = sum((xi-mx)*(yi-my) for xi,yi in zip(x,y)) / sum((xi-mx)**2 for xi in x)
    b = my - m*mx
    y_pred = [m*xi+b for xi in x]
    ss_res = sum((yi-yp)**2 for yi,yp in zip(y,y_pred))
    ss_tot = sum((yi-my)**2 for yi in y)
    r2 = 1 - ss_res/ss_tot if ss_tot else 0
    return {"slope":round(m,6),"intercept":round(b,6),
            "equation":f"y = {round(m,4)}x + {round(b,4)}",
            "r_squared":round(r2,6)}

def z_score(x: float, mu: float, sigma: float) -> float:
    """Standard score: how many std devs from the mean."""
    return round((x-mu)/sigma, 6) if sigma else 0.0

def combinations(n: int, r: int) -> int:
    return math.comb(n, r)

def permutations_count(n: int, r: int) -> int:
    return math.perm(n, r)

def probability_basics() -> dict:
    return {
        "P(A)":        "Probability of A: 0 <= P(A) <= 1",
        "P(not A)":    "1 - P(A)",
        "P(A or B)":   "P(A) + P(B) - P(A and B)",
        "P(A and B)":  "P(A) * P(B)  if A and B are independent",
        "Bayes":       "P(A|B) = P(B|A)*P(A) / P(B)",
        "Expected_Value": "E[X] = sum(x * P(x))",
        "Normal_68_95_99": "68% within 1σ, 95% within 2σ, 99.7% within 3σ",
    }


# ═══════════════════════════════════════════════════
#  SECTION 6 — UNIT CONVERSION
# ═══════════════════════════════════════════════════

CONVERSIONS = {
    # Length → meters
    "km_m":     1000,      "m_km":     0.001,
    "m_cm":     100,       "cm_m":     0.01,
    "m_mm":     1000,      "mm_m":     0.001,
    "mile_km":  1.60934,   "km_mile":  0.621371,
    "ft_m":     0.3048,    "m_ft":     3.28084,
    "inch_cm":  2.54,      "cm_inch":  0.393701,
    "yard_m":   0.9144,    "m_yard":   1.09361,
    "nm_m":     1852,      "m_nm":     0.000539957,  # nautical miles
    # Weight → kg
    "kg_g":     1000,      "g_kg":     0.001,
    "kg_lb":    2.20462,   "lb_kg":    0.453592,
    "kg_oz":    35.274,    "oz_kg":    0.0283495,
    "kg_tonne": 0.001,     "tonne_kg": 1000,
    "kg_stone": 0.157473,  "stone_kg": 6.35029,
    # Data
    "mb_gb":    0.000977,  "gb_mb":    1024,
    "gb_tb":    0.000977,  "tb_gb":    1024,
    "kb_mb":    0.000977,  "mb_kb":    1024,
    "tb_pb":    0.000977,  "pb_tb":    1024,
    "b_kb":     0.000977,  "kb_b":     1024,
    # Speed → m/s
    "kmh_ms":   0.27778,   "ms_kmh":   3.6,
    "mph_kmh":  1.60934,   "kmh_mph":  0.621371,
    "knot_kmh": 1.852,     "kmh_knot": 0.539957,
    # Area → m²
    "km2_m2":   1e6,       "m2_km2":   1e-6,
    "ha_m2":    10000,     "m2_ha":    0.0001,
    "acre_m2":  4046.86,   "m2_acre":  0.000247105,
    # Time
    "h_min":    60,        "min_h":    1/60,
    "h_s":      3600,      "s_h":      1/3600,
    "day_h":    24,        "h_day":    1/24,
    "week_day": 7,         "day_week": 1/7,
    "year_day": 365.25,    "day_year": 1/365.25,
    # Pressure
    "atm_pa":   101325,    "pa_atm":   9.86923e-6,
    "bar_pa":   100000,    "pa_bar":   1e-5,
    "psi_pa":   6894.76,   "pa_psi":   0.000145038,
}

def convert(value: float, from_unit: str, to_unit: str) -> dict:
    # Temperature special cases
    pairs = [(from_unit.lower(), to_unit.lower())]
    temp_map = {
        ("c","f"):   lambda v: v*9/5+32,
        ("f","c"):   lambda v: (v-32)*5/9,
        ("c","k"):   lambda v: v+273.15,
        ("k","c"):   lambda v: v-273.15,
        ("f","k"):   lambda v: (v-32)*5/9+273.15,
        ("k","f"):   lambda v: (v-273.15)*9/5+32,
        ("c","r"):   lambda v: (v+273.15)*9/5,   # Rankine
        ("r","c"):   lambda v: (v*5/9)-273.15,
    }
    pair = (from_unit.lower(), to_unit.lower())
    if pair in temp_map:
        return {"result": round(temp_map[pair](value), 6), "from": from_unit, "to": to_unit}

    key = f"{from_unit.lower()}_{to_unit.lower()}"
    if key in CONVERSIONS:
        return {"result": round(value * CONVERSIONS[key], 8), "from": from_unit, "to": to_unit}

    # Try two-step conversion via common base
    return {"error": f"Conversion '{from_unit}→{to_unit}' not found.",
            "tip": "Available unit pairs: " + ", ".join(list(CONVERSIONS.keys())[:15]) + "..."}


# ═══════════════════════════════════════════════════
#  SECTION 7 — FINANCIAL MATHEMATICS
# ═══════════════════════════════════════════════════

def compound_interest(principal: float, rate: float,
                       n: int, time: float) -> dict:
    """
    A = P(1 + r/n)^(nt)
    principal: initial amount
    rate:      annual interest rate (decimal, e.g. 0.05 for 5%)
    n:         compounds per year
    time:      years
    """
    amount = principal * (1 + rate/n) ** (n*time)
    return {"principal": principal, "rate_pct": rate*100,
            "compounds_per_year": n, "years": time,
            "final_amount": round(amount, 2),
            "interest_earned": round(amount-principal, 2)}

def simple_interest(principal: float, rate: float, time: float) -> dict:
    interest = principal * rate * time
    return {"principal": principal, "rate_pct": rate*100, "years": time,
            "interest": round(interest, 2),
            "total": round(principal+interest, 2)}

def present_value(future_value: float, rate: float, periods: int) -> float:
    """PV = FV / (1+r)^n"""
    return round(future_value / (1+rate)**periods, 4)

def future_value(present: float, rate: float, periods: int) -> float:
    return round(present * (1+rate)**periods, 4)

def mortgage_payment(principal: float, annual_rate: float,
                      years: int) -> dict:
    """Monthly mortgage payment calculation."""
    r = annual_rate / 12
    n = years * 12
    if r == 0:
        payment = principal / n
    else:
        payment = principal * (r*(1+r)**n) / ((1+r)**n - 1)
    total = payment * n
    return {"principal": principal, "annual_rate_pct": annual_rate*100,
            "years": years, "monthly_payment": round(payment, 2),
            "total_paid": round(total, 2),
            "total_interest": round(total-principal, 2)}

def roi(gain: float, cost: float) -> dict:
    r = (gain-cost)/cost*100 if cost else 0
    return {"gain": gain, "cost": cost,
            "roi_pct": round(r, 4), "net_profit": round(gain-cost, 4)}


# ═══════════════════════════════════════════════════
#  SECTION 8 — LOGIC & BOOLEAN ALGEBRA
# ═══════════════════════════════════════════════════

LOGIC_REFERENCE = {
    "Gates": {
        "AND":  "Output True only if ALL inputs are True.",
        "OR":   "Output True if ANY input is True.",
        "NOT":  "Inverts the input.",
        "NAND": "NOT AND — False only if all inputs True.",
        "NOR":  "NOT OR — True only if all inputs False.",
        "XOR":  "Exclusive OR — True if inputs DIFFER.",
        "XNOR": "True if inputs are the SAME.",
    },
    "Laws": {
        "Identity":      "A AND 1 = A;  A OR 0 = A",
        "Null":          "A AND 0 = 0;  A OR 1 = 1",
        "Idempotent":    "A AND A = A;  A OR A = A",
        "Complement":    "A AND NOT(A) = 0;  A OR NOT(A) = 1",
        "Double_Neg":    "NOT(NOT(A)) = A",
        "Commutative":   "A AND B = B AND A",
        "Associative":   "(A AND B) AND C = A AND (B AND C)",
        "Distributive":  "A AND (B OR C) = (A AND B) OR (A AND C)",
        "De_Morgan_1":   "NOT(A AND B) = NOT(A) OR NOT(B)",
        "De_Morgan_2":   "NOT(A OR B) = NOT(A) AND NOT(B)",
        "Absorption":    "A AND (A OR B) = A",
    },
    "Propositional_Logic": {
        "Modus_Ponens":   "If P→Q and P, then Q.",
        "Modus_Tollens":  "If P→Q and NOT Q, then NOT P.",
        "Hypothetical":   "If P→Q and Q→R, then P→R.",
        "Disjunctive_Syllogism": "If P OR Q, and NOT P, then Q.",
        "Contradiction":  "P AND NOT P is always False.",
        "Tautology":      "P OR NOT P is always True.",
    }
}

def truth_table(expr: str, variables: list) -> list:
    """Generate a truth table for a boolean expression."""
    rows = []
    for combo in itertools.product([False, True], repeat=len(variables)):
        env = dict(zip(variables, combo))
        safe_expr = expr.replace("AND"," and ").replace("OR"," or ").replace("NOT ","not ")
        try:
            result = eval(safe_expr, {"__builtins__": {}}, env)
        except:
            result = None
        rows.append({**env, "result": result})
    return rows


# ═══════════════════════════════════════════════════
#  SECTION 9 — COMBINATORICS
# ═══════════════════════════════════════════════════

def count_subsets(n: int) -> int:
    """Number of subsets of a set with n elements = 2^n."""
    return 2**n

def stirling_second(n: int, k: int) -> int:
    """Stirling numbers of the second kind — ways to partition n into k non-empty subsets."""
    if n == k == 0: return 1
    if n == 0 or k == 0: return 0
    return k * stirling_second(n-1,k) + stirling_second(n-1,k-1)

def catalan(n: int) -> int:
    """nth Catalan number — counts many combinatorial structures."""
    return math.comb(2*n, n) // (n+1)

def derangements(n: int) -> int:
    """Number of permutations with no fixed points."""
    if n == 0: return 1
    if n == 1: return 0
    return (n-1) * (derangements(n-1) + derangements(n-2))

def bell_number(n: int) -> int:
    """Bell number — total partitions of a set of n elements."""
    if n == 0: return 1
    triangle = [[0]*(n+1) for _ in range(n+1)]
    triangle[0][0] = 1
    for i in range(1, n+1):
        triangle[i][0] = triangle[i-1][i-1]
        for j in range(1, i+1):
            triangle[i][j] = triangle[i][j-1] + triangle[i-1][j-1]
    return triangle[n][0]


# ═══════════════════════════════════════════════════
#  SECTION 10 — CALCULUS CONCEPTS (REFERENCE)
# ═══════════════════════════════════════════════════

CALCULUS_REFERENCE = {
    "Limits": {
        "definition": "lim(x→a) f(x) = L means f(x) approaches L as x approaches a.",
        "L_Hopital":  "If lim gives 0/0 or ∞/∞, differentiate numerator and denominator separately.",
    },
    "Derivatives": {
        "definition":     "f'(x) = lim(h→0) [f(x+h)-f(x)] / h",
        "power_rule":     "d/dx[x^n] = n·x^(n-1)",
        "product_rule":   "d/dx[uv] = u'v + uv'",
        "quotient_rule":  "d/dx[u/v] = (u'v - uv') / v²",
        "chain_rule":     "d/dx[f(g(x))] = f'(g(x))·g'(x)",
        "common": {
            "sin(x)":   "cos(x)",   "cos(x)":  "-sin(x)",
            "tan(x)":   "sec²(x)",  "e^x":     "e^x",
            "ln(x)":    "1/x",      "a^x":     "a^x·ln(a)",
            "sqrt(x)":  "1/(2√x)",  "1/x":     "-1/x²",
        }
    },
    "Integrals": {
        "definition":   "∫f(x)dx — antiderivative of f(x)",
        "power_rule":   "∫x^n dx = x^(n+1)/(n+1) + C",
        "common": {
            "∫sin(x)dx": "-cos(x)+C", "∫cos(x)dx": "sin(x)+C",
            "∫e^x dx":   "e^x+C",     "∫1/x dx":   "ln|x|+C",
            "∫x^n dx":   "x^(n+1)/(n+1)+C (n≠-1)",
        }
    },
    "Numerical_Differentiation": "f'(x) ≈ [f(x+h)-f(x-h)] / (2h)  — central difference",
    "Numerical_Integration":     "Simpson's rule, Trapezoidal rule, Gaussian quadrature",
}

def numerical_derivative(f, x: float, h: float = 1e-7) -> float:
    """Central difference numerical derivative."""
    return (f(x+h) - f(x-h)) / (2*h)

def trapezoidal_integral(f, a: float, b: float, n: int = 1000) -> float:
    """Trapezoidal rule numerical integration."""
    h = (b-a)/n
    total = (f(a)+f(b))/2
    for i in range(1, n):
        total += f(a + i*h)
    return round(total*h, 10)


# ═══════════════════════════════════════════════════
#  MAIN RUN FUNCTION
# ═══════════════════════════════════════════════════

def run(query: str) -> str:
    import json
    q = query.lower()

    # Expression calculator
    expr = re.sub(r"(calculate|compute|what is|evaluate|solve)\s*","", q).strip()
    if re.search(r"[\d\+\-\*\/\(\)\^]", expr) and len(expr) < 200:
        result = calculate(expr)
        if "result" in result:
            return f"{result['expression']} = {result['result']}"

    if "prime" in q:
        nums = re.findall(r"\d+", q)
        if nums:
            n = int(nums[0])
            if n > 1000:
                return f"First prime above 1000: {next(x for x in range(1001,2000) if is_prime(x))}"
            return f"{n} is {'a prime' if is_prime(n) else 'not a prime'} number."
        return f"First 25 primes: {primes_up_to(100)}"

    if "fibonacci" in q:
        nums = re.findall(r"\d+", q)
        n = int(nums[0]) if nums else 10
        n = min(n, 50)
        return f"First {n} Fibonacci numbers: {fibonacci(n)}"

    if "convert" in q:
        parts  = re.findall(r"[\d.]+|[a-zA-Z]+", q)
        nums   = [p for p in parts if re.match(r"[\d.]+",p)]
        words  = [p for p in parts if p.isalpha() and p not in
                  ("convert","to","from","in","the","a")]
        if nums and len(words) >= 2:
            result = convert(float(nums[0]), words[0], words[1])
            if "result" in result:
                return f"{nums[0]} {words[0]} = {result['result']} {words[1]}"
            return result.get("error","Conversion failed.")
        return "Try: 'convert 100 km to mile' or 'convert 32 f to c'"

    if "circle" in q:
        nums = re.findall(r"[\d.]+", q)
        if nums: return json.dumps(circle(float(nums[0])), indent=2)

    if "triangle" in q:
        nums = re.findall(r"[\d.]+", q)
        if len(nums) >= 3: return json.dumps(triangle(float(nums[0]),float(nums[1]),float(nums[2])), indent=2)

    if "sphere" in q:
        nums = re.findall(r"[\d.]+", q)
        if nums: return json.dumps(sphere(float(nums[0])), indent=2)

    if "cylinder" in q:
        nums = re.findall(r"[\d.]+", q)
        if len(nums) >= 2: return json.dumps(cylinder(float(nums[0]),float(nums[1])), indent=2)

    if "mortgage" in q:
        nums = re.findall(r"[\d.]+", q)
        if len(nums) >= 3:
            return json.dumps(mortgage_payment(float(nums[0]),float(nums[1])/100,int(nums[2])), indent=2)

    if "compound interest" in q:
        nums = re.findall(r"[\d.]+", q)
        if len(nums) >= 3:
            return json.dumps(compound_interest(float(nums[0]),float(nums[1])/100,12,float(nums[2])), indent=2)

    if "number info" in q or "analyse number" in q:
        nums = re.findall(r"\d+", q)
        if nums: return json.dumps(number_info(int(nums[0])), indent=2)

    if "statistics" in q or "describe" in q:
        return ("Pass a list directly:\nfrom skill_math_reasoning import describe\n"
                "print(describe([2,4,4,4,5,5,7,9]))")

    if "logic" in q or "boolean" in q:
        return json.dumps(LOGIC_REFERENCE["Laws"], indent=2)

    if "derivative" in q or "calculus" in q:
        return json.dumps(CALCULUS_REFERENCE["Derivatives"]["common"], indent=2)

    if "integral" in q:
        return json.dumps(CALCULUS_REFERENCE["Integrals"]["common"], indent=2)

    if "probability" in q:
        return json.dumps(probability_basics(), indent=2)

    if "catalan" in q:
        nums = re.findall(r"\d+", q)
        n = int(nums[0]) if nums else 5
        return f"Catalan({n}) = {catalan(n)}"

    return ("Math skill ready. Try:\n"
            "  • 'calculate sqrt(144) + factorial(5)'\n"
            "  • 'is 97 prime?'\n"
            "  • 'fibonacci 15'\n"
            "  • 'convert 100 km to mile'\n"
            "  • 'convert 98.6 f to c'\n"
            "  • 'circle radius 7'\n"
            "  • 'sphere radius 3'\n"
            "  • 'cylinder 4 10'\n"
            "  • 'triangle 3 4 5'\n"
            "  • 'mortgage 200000 5 30'\n"
            "  • 'compound interest 10000 5 10'\n"
            "  • 'number info 28'\n"
            "  • 'boolean logic laws'\n"
            "  • 'common derivatives'\n"
            "  • 'probability basics'")


if __name__ == "__main__":
    import json
    print("=== Number Info (28) ===")
    print(json.dumps(number_info(28), indent=2))
    print("\n=== Sphere r=5 ===")
    print(json.dumps(sphere(5), indent=2))
    print("\n=== Regression ===")
    print(linear_regression([1,2,3,4,5],[2,4,5,4,5]))
    print("\n=== Mortgage $300k 6% 30yr ===")
    print(json.dumps(mortgage_payment(300000, 0.06, 30), indent=2))
    print("\n=== Convert 72°F to C ===")
    print(convert(72, "f", "c"))
    print("\n=== Primes to 50 ===")
    print(primes_up_to(50))

# ═══════════════════════════════════════════════════
#  SECTION 11 — NUMBER BASES & DIGITAL SYSTEMS
# ═══════════════════════════════════════════════════

def convert_base(number: str, from_base: int, to_base: int) -> str:
    """Convert a number string between any two bases (2-36)."""
    try:
        decimal = int(number, from_base)
        if to_base == 10: return str(decimal)
        digits = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
        result = ""
        n = decimal
        while n:
            result = digits[n % to_base] + result
            n //= to_base
        return result or "0"
    except Exception as e:
        return f"Error: {e}"

DIGITAL_SYSTEMS = {
    "Two_Complement": {
        "description": "Standard way computers represent signed integers.",
        "positive":    "Same as unsigned binary.",
        "negative":    "Invert all bits, then add 1.",
        "example_8bit":{"127":"01111111","-1":"11111111","-128":"10000000","0":"00000000"},
        "range_8bit":  "-128 to 127",
        "range_16bit": "-32768 to 32767",
        "range_32bit": "-2147483648 to 2147483647",
        "range_64bit": "-9223372036854775808 to 9223372036854775807",
    },
    "Bitwise_Operations": {
        "AND  (&)":  "1 only if both bits are 1. Use: masking, checking bits.",
        "OR   (|)":  "1 if either bit is 1. Use: setting bits.",
        "XOR  (^)":  "1 if bits differ. Use: toggling bits, swap without temp.",
        "NOT  (~)":  "Inverts all bits. ~n = -(n+1) in two's complement.",
        "LSHIFT(<<)":"Multiply by 2^n. n<<3 = n*8.",
        "RSHIFT(>>)":"Divide by 2^n. n>>1 = n//2.",
        "tricks": {
            "check_even":   "n & 1 == 0",
            "check_power2": "n & (n-1) == 0",
            "set_bit_k":    "n | (1 << k)",
            "clear_bit_k":  "n & ~(1 << k)",
            "toggle_bit_k": "n ^ (1 << k)",
            "check_bit_k":  "(n >> k) & 1",
            "swap_no_temp": "a^=b; b^=a; a^=b",
            "abs_no_branch":"(n ^ (n>>31)) - (n>>31)",
        }
    },
    "IEEE_754_Float": {
        "single_32":  "1 sign + 8 exponent + 23 mantissa bits.",
        "double_64":  "1 sign + 11 exponent + 52 mantissa bits.",
        "special":    {"inf":"Exponent all 1s, mantissa 0.","nan":"Exponent all 1s, mantissa nonzero.","0":"Exponent and mantissa all 0."},
        "precision":  "Single: ~7 decimal digits. Double: ~15 decimal digits.",
        "gotcha":     "0.1 + 0.2 != 0.3 in floating point — use decimal module for finance.",
    },
    "Logic_Gates_Truth": {
        "AND":  {"00":0,"01":0,"10":0,"11":1},
        "OR":   {"00":0,"01":1,"10":1,"11":1},
        "XOR":  {"00":0,"01":1,"10":1,"11":0},
        "NAND": {"00":1,"01":1,"10":1,"11":0},
        "NOR":  {"00":1,"01":0,"10":0,"11":0},
        "XNOR": {"00":1,"01":0,"10":0,"11":1},
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 12 — GRAPH THEORY
# ═══════════════════════════════════════════════════

def topological_sort(graph: dict) -> list:
    """Kahn's algorithm — topological ordering of a DAG."""
    from collections import deque
    in_degree = {u: 0 for u in graph}
    for u in graph:
        for v in graph[u]:
            in_degree[v] = in_degree.get(v, 0) + 1
    queue  = deque(u for u in in_degree if in_degree[u] == 0)
    result = []
    while queue:
        u = queue.popleft()
        result.append(u)
        for v in graph.get(u, []):
            in_degree[v] -= 1
            if in_degree[v] == 0:
                queue.append(v)
    return result if len(result) == len(graph) else []  # empty = cycle detected

def has_cycle(graph: dict) -> bool:
    """Detect cycle in directed graph using DFS."""
    WHITE, GRAY, BLACK = 0, 1, 2
    color = {u: WHITE for u in graph}
    def dfs(u):
        color[u] = GRAY
        for v in graph.get(u, []):
            if color[v] == GRAY: return True
            if color[v] == WHITE and dfs(v): return True
        color[u] = BLACK
        return False
    return any(dfs(u) for u in graph if color[u] == WHITE)

def kruskal_mst(edges: list, n: int) -> list:
    """Kruskal's Minimum Spanning Tree. edges = [(weight, u, v)]."""
    parent = list(range(n))
    def find(x):
        while parent[x] != x: parent[x] = parent[parent[x]]; x = parent[x]
        return x
    def union(x, y):
        px, py = find(x), find(y)
        if px == py: return False
        parent[px] = py; return True
    mst, cost = [], 0
    for w, u, v in sorted(edges):
        if union(u, v):
            mst.append((u, v, w)); cost += w
    return {"edges": mst, "total_cost": cost}

GRAPH_THEORY_REFERENCE = {
    "Types": {
        "Directed":      "Edges have direction (u→v).",
        "Undirected":    "Edges have no direction.",
        "Weighted":      "Edges have numeric weights.",
        "DAG":           "Directed Acyclic Graph — no cycles. Used in scheduling, build systems.",
        "Tree":          "Connected undirected graph with no cycles. N nodes, N-1 edges.",
        "Bipartite":     "Nodes split into two sets — edges only between sets.",
        "Complete":      "Every pair of nodes connected. K_n has n(n-1)/2 edges.",
        "Sparse":        "Few edges relative to nodes. Use adjacency list.",
        "Dense":         "Many edges. Use adjacency matrix.",
    },
    "Key_Theorems": {
        "Euler_Path":    "Exists iff exactly 0 or 2 nodes have odd degree.",
        "Euler_Circuit": "Exists iff all nodes have even degree.",
        "Hamilton":      "Path visiting each node exactly once. NP-complete to find.",
        "Four_Color":    "Any planar map can be coloured with 4 colours.",
        "Handshaking":   "Sum of all degrees = 2 × number of edges.",
        "Planar":        "Can be drawn without edge crossings. |E| ≤ 3|V| - 6.",
    },
    "Algorithms_Summary": {
        "BFS":            "Shortest path unweighted. O(V+E).",
        "DFS":            "Cycle detection, topological sort. O(V+E).",
        "Dijkstra":       "Shortest path weighted (non-negative). O((V+E)logV).",
        "Bellman_Ford":   "Shortest path with negative weights. O(VE).",
        "Floyd_Warshall": "All-pairs shortest path. O(V³).",
        "Kruskal":        "Minimum spanning tree. O(E log E).",
        "Prim":           "MST starting from a vertex. O(E log V).",
        "Tarjan":         "Strongly connected components. O(V+E).",
        "A_Star":         "Heuristic shortest path. Faster than Dijkstra when good heuristic.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 13 — INFORMATION THEORY
# ═══════════════════════════════════════════════════

def shannon_entropy(probabilities: list) -> float:
    """Shannon entropy H(X) = -sum(p * log2(p)). Measures information content."""
    return round(-sum(p * math.log2(p) for p in probabilities if p > 0), 6)

def entropy_of_string(s: str) -> dict:
    """Calculate Shannon entropy of a string (e.g., to detect encryption/compression)."""
    from collections import Counter
    if not s: return {"entropy": 0, "interpretation": "Empty string"}
    freq   = Counter(s)
    total  = len(s)
    probs  = [c/total for c in freq.values()]
    h      = shannon_entropy(probs)
    max_h  = math.log2(len(freq)) if len(freq) > 1 else 0
    return {
        "entropy":       h,
        "max_entropy":   round(max_h, 4),
        "normalised":    round(h/max_h, 4) if max_h else 0,
        "unique_chars":  len(freq),
        "interpretation":(
            "Likely encrypted or compressed (high randomness)" if h > 7.0 else
            "Likely binary or encoded data"                    if h > 5.5 else
            "Natural language or structured data"              if h > 3.5 else
            "Highly repetitive or simple data"
        )
    }

INFORMATION_THEORY = {
    "Entropy":          "H(X) = -Σ p(x)·log₂p(x). Bits of information per symbol.",
    "Cross_Entropy":    "H(p,q) = -Σ p(x)·log q(x). Used as ML loss function.",
    "KL_Divergence":    "D_KL(P||Q) = Σ P·log(P/Q). Distance between distributions.",
    "Mutual_Information":"I(X;Y) = H(X) - H(X|Y). Shared information between variables.",
    "Channel_Capacity": "C = max I(X;Y). Maximum reliable transmission rate.",
    "Compression": {
        "Lossless": "Huffman, LZ77, DEFLATE, Brotli — exact reconstruction.",
        "Lossy":    "JPEG, MP3, H.264 — some information discarded.",
        "Huffman":  "Variable-length codes — frequent symbols get shorter codes.",
        "Run_Length":"AAABBBCC → 3A3B2C. Good for images with uniform regions.",
        "LZ77":     "Sliding window — references earlier occurrences. Used in gzip.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 14 — NETWORKING PROTOCOLS (DEEP)
# ═══════════════════════════════════════════════════

NETWORKING_DEEP = {
    "OSI_Model": {
        "7_Application":    "HTTP, HTTPS, DNS, FTP, SMTP, SSH.",
        "6_Presentation":   "Encryption, encoding, compression (TLS, JPEG).",
        "5_Session":        "Session establishment, management (RPC, NetBIOS).",
        "4_Transport":      "TCP, UDP — ports, reliability, flow control.",
        "3_Network":        "IP, ICMP, ARP — routing between networks.",
        "2_Data_Link":      "Ethernet, WiFi, MAC addresses — local delivery.",
        "1_Physical":       "Cables, radio, optical — raw bit transmission.",
    },
    "TCP_Handshake": {
        "steps":   ["Client → SYN","Server → SYN-ACK","Client → ACK"],
        "teardown":["Client → FIN","Server → ACK","Server → FIN","Client → ACK"],
        "states":  ["LISTEN","SYN_SENT","SYN_RECEIVED","ESTABLISHED","TIME_WAIT","CLOSED"],
        "SYN_flood_defense":"SYN cookies — server doesn't allocate state until handshake complete.",
    },
    "DNS_Resolution": {
        "steps": [
            "1. Browser cache check.",
            "2. OS cache / hosts file.",
            "3. Recursive resolver (ISP or 8.8.8.8).",
            "4. Root nameserver → TLD nameserver (.com, .org).",
            "5. Authoritative nameserver → IP address returned.",
            "6. Result cached with TTL.",
        ],
        "record_types":{
            "A":     "IPv4 address.",
            "AAAA":  "IPv6 address.",
            "CNAME": "Alias to another domain.",
            "MX":    "Mail server.",
            "TXT":   "Text — SPF, DKIM, verification.",
            "NS":    "Authoritative nameserver.",
            "PTR":   "Reverse DNS — IP to name.",
            "SRV":   "Service location.",
            "SOA":   "Start of Authority — zone metadata.",
            "CAA":   "Certificate Authority Authorisation.",
        }
    },
    "HTTP_Methods": {
        "GET":     "Retrieve resource. Safe, idempotent. No body.",
        "POST":    "Create resource. Not idempotent. Has body.",
        "PUT":     "Replace resource. Idempotent. Has body.",
        "PATCH":   "Partial update. Not necessarily idempotent.",
        "DELETE":  "Remove resource. Idempotent.",
        "HEAD":    "GET without body — check headers only.",
        "OPTIONS": "Describe communication options. Used in CORS preflight.",
        "TRACE":   "Echo request — disable in production (XST attack).",
        "CONNECT": "Establish tunnel (used for HTTPS through proxies).",
    },
    "HTTP2_vs_HTTP3": {
        "HTTP1.1": "Text-based. One request per connection (pipelining fragile).",
        "HTTP2":   "Binary. Multiplexing multiple streams per connection. Header compression (HPACK).",
        "HTTP3":   "QUIC (UDP-based). Eliminates head-of-line blocking. Faster handshake.",
        "QUIC":    "0-RTT connection setup. Built-in TLS 1.3. Connection migration (mobile).",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 15 — OPERATING SYSTEMS CONCEPTS
# ═══════════════════════════════════════════════════

OPERATING_SYSTEMS = {
    "Process_vs_Thread": {
        "Process":  "Independent memory space. Heavier to create. Failure isolated.",
        "Thread":   "Shared memory. Lighter. Failure can crash whole process.",
        "Context_Switch": "Saving and restoring CPU state — threads cheaper to switch.",
        "IPC":      "Inter-Process Communication: pipes, sockets, shared memory, message queues.",
    },
    "Memory_Management": {
        "Virtual_Memory":   "Abstracts physical RAM — each process sees own address space.",
        "Paging":           "Divide memory into fixed-size pages — maps to physical frames.",
        "Segmentation":     "Divide into logical segments (code, stack, heap).",
        "TLB":              "Translation Lookaside Buffer — cache for page table lookups.",
        "Page_Fault":       "Access to page not in RAM — OS loads from disk.",
        "Thrashing":        "Excessive paging — too many processes for available RAM.",
        "Stack_vs_Heap":    "Stack: fixed size, fast, LIFO, local vars. Heap: dynamic, slower, manual/GC.",
    },
    "Scheduling_Algorithms": {
        "FCFS":     "First Come First Served. Simple, convoy effect.",
        "SJF":      "Shortest Job First. Optimal average wait, requires knowing duration.",
        "Round_Robin":"Time slices. Fair. Context switch overhead.",
        "Priority":  "Higher priority runs first. Starvation risk.",
        "MLFQ":     "Multi-Level Feedback Queue. Adapts to process behaviour.",
        "CFS":      "Linux Completely Fair Scheduler — red-black tree, virtual runtime.",
    },
    "File_Systems": {
        "ext4":     "Linux default. Journaling. Extents. Max 1EB volume.",
        "NTFS":     "Windows default. ACLs, encryption, journaling, compression.",
        "APFS":     "Apple. Copy-on-write. Snapshots. SSD-optimised.",
        "ZFS":      "Checksums, snapshots, RAID-Z, compression, dedup.",
        "Btrfs":    "Linux. Copy-on-write, snapshots, RAID support.",
        "FAT32":    "Legacy. Max 4GB file. Universal compatibility.",
        "exFAT":    "FAT32 successor. Large files. Flash drives.",
        "XFS":      "High-performance journaling. Large files. Parallel I/O.",
    },
    "Linux_Key_Commands": {
        "Process":  "ps aux, top, htop, kill, nice, ionice, strace, lsof",
        "Network":  "netstat, ss, ip addr, ip route, ping, traceroute, nmap, tcpdump, curl",
        "Files":    "find, grep, sed, awk, sort, uniq, wc, cut, xargs, tar, rsync",
        "Disk":     "df, du, lsblk, fdisk, mount, iostat, hdparm",
        "Users":    "useradd, usermod, passwd, sudo, su, chmod, chown, groups",
        "System":   "systemctl, journalctl, dmesg, uname, uptime, free, vmstat",
        "Security": "who, last, w, history, auditctl, fail2ban, ufw, iptables",
    }
}

