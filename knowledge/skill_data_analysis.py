"""
skill_data_analysis.py  (ENRICHED v2)
──────────────────────────────────────
Deep data analysis knowledge for your AI:
- Descriptive statistics (full suite)
- Inferential statistics concepts
- CSV / JSON / text loading
- Pattern & anomaly detection
- Correlation & regression
- Data cleaning techniques
- Time series analysis
- Data quality assessment
- Visualisation guidance
- Machine learning concepts reference
No external dependencies for core functions.
Optional: pip install pandas numpy matplotlib scipy
"""

import json, csv, math, re, datetime
from pathlib import Path
from collections import Counter


# ═══════════════════════════════════════════════════
#  SECTION 1 — DESCRIPTIVE STATISTICS
# ═══════════════════════════════════════════════════

def mean(data):        return sum(data)/len(data) if data else 0.0
def median(data):
    s=sorted(data); n=len(s)
    return s[n//2] if n%2 else (s[n//2-1]+s[n//2])/2
def mode(data):
    c=Counter(data); m=max(c.values())
    return [k for k,v in c.items() if v==m]
def variance(data, pop=False):
    if len(data)<2: return 0.0
    mu=mean(data); d=len(data) if pop else len(data)-1
    return sum((x-mu)**2 for x in data)/d
def std_dev(data, pop=False): return math.sqrt(variance(data,pop))
def percentile(data, p):
    s=sorted(data); idx=(p/100)*(len(s)-1)
    lo,hi=int(idx),min(int(idx)+1,len(s)-1)
    return s[lo]+(idx-lo)*(s[hi]-s[lo])
def iqr(data): return percentile(data,75)-percentile(data,25)
def skewness(data):
    n=len(data); mu=mean(data); s=std_dev(data)
    if s==0: return 0.0
    return (n/((n-1)*(n-2)))*sum(((x-mu)/s)**3 for x in data) if n>2 else 0.0
def kurtosis(data):
    n=len(data); mu=mean(data); s=std_dev(data)
    if s==0: return 0.0
    return (sum(((x-mu)/s)**4 for x in data)/n)-3

def describe(data: list) -> dict:
    """Full descriptive statistics for a numeric list."""
    if not data: return {"error":"Empty dataset"}
    s=sorted(data); n=len(s)
    q1=percentile(data,25); q3=percentile(data,75)
    return {
        "count":    n,
        "min":      min(data),  "max":      max(data),
        "range":    max(data)-min(data),
        "mean":     round(mean(data),6),
        "median":   round(median(data),6),
        "mode":     mode(data),
        "std_dev":  round(std_dev(data),6),
        "variance": round(variance(data),6),
        "q1":       round(q1,6), "q3": round(q3,6),
        "iqr":      round(q3-q1,6),
        "skewness": round(skewness(data),4),
        "kurtosis": round(kurtosis(data),4),
        "cv_pct":   round(std_dev(data)/mean(data)*100,4) if mean(data) else None,
        "sum":      sum(data),
    }


# ═══════════════════════════════════════════════════
#  SECTION 2 — INFERENTIAL STATISTICS CONCEPTS
# ═══════════════════════════════════════════════════

INFERENTIAL_STATS = {
    "Hypothesis_Testing": {
        "null_hypothesis":        "H₀ — the default assumption (no effect, no difference).",
        "alternative_hypothesis": "H₁ — what we're trying to prove.",
        "p_value":  "Probability of observing results at least as extreme if H₀ is true.",
        "alpha":    "Significance level — commonly 0.05. Reject H₀ if p < α.",
        "type_I":   "False positive — rejecting H₀ when it's actually true.",
        "type_II":  "False negative — failing to reject H₀ when it's actually false.",
        "power":    "1 - P(Type II error). Probability of correctly rejecting false H₀.",
    },
    "Common_Tests": {
        "t_test":       "Compare means of two groups. Requires normality.",
        "chi_squared":  "Test relationship between categorical variables.",
        "ANOVA":        "Compare means of 3+ groups simultaneously.",
        "Mann_Whitney": "Non-parametric alternative to t-test.",
        "Wilcoxon":     "Non-parametric paired test.",
        "Kolmogorov_Smirnov": "Test if data follows a given distribution.",
        "F_test":       "Compare variances of two populations.",
    },
    "Confidence_Intervals": {
        "definition": "Range likely to contain true parameter with given confidence.",
        "95_CI":      "95% of such intervals would contain the true value.",
        "formula":    "CI = sample_mean ± z * (std_dev / sqrt(n))",
        "z_values":   {"90%": 1.645, "95%": 1.960, "99%": 2.576},
    },
    "Effect_Size": {
        "Cohen_d":  "Standardised difference between two means. Small=0.2, Med=0.5, Large=0.8",
        "r":        "Correlation effect. Small=0.1, Medium=0.3, Large=0.5",
        "Eta_sq":   "Proportion of variance explained. For ANOVA.",
    }
}


# ═══════════════════════════════════════════════════
#  SECTION 3 — DATA LOADING
# ═══════════════════════════════════════════════════

def load_csv(path: str) -> dict:
    """Load CSV and return full summary with per-column stats."""
    p = Path(path)
    if not p.exists(): return {"error": f"File not found: {path}"}
    rows=[]; headers=[]
    with open(p, newline="", encoding="utf-8-sig") as f:
        reader=csv.DictReader(f)
        headers=reader.fieldnames or []
        for row in reader: rows.append(row)
    if not rows: return {"error":"CSV is empty","headers":headers}

    numeric, categorical = {}, {}
    for col in headers:
        vals, cats = [], []
        for row in rows:
            try:    vals.append(float(row[col]))
            except: cats.append(row[col])
        if len(vals) > len(cats): numeric[col]=vals
        else:                     categorical[col]=cats

    return {
        "rows":              len(rows),
        "columns":           len(headers),
        "headers":           headers,
        "numeric_columns":   list(numeric.keys()),
        "categorical_columns": list(categorical.keys()),
        "missing_values":    {col: sum(1 for r in rows if not r.get(col,"").strip()) for col in headers},
        "numeric_stats":     {col: describe(vals) for col,vals in numeric.items()},
        "categorical_stats": {col: {"unique": len(set(cats)), "top5": Counter(cats).most_common(5)}
                              for col,cats in categorical.items()},
    }

def load_json(path: str) -> dict:
    """Load and summarise a JSON file."""
    p = Path(path)
    if not p.exists(): return {"error": f"File not found: {path}"}
    with open(p) as f: data=json.load(f)
    def summarise(obj, depth=0):
        if depth>4: return "..."
        if isinstance(obj,dict):
            return {k:summarise(v,depth+1) for k,v in list(obj.items())[:10]}
        if isinstance(obj,list):
            sample = [summarise(x,depth+1) for x in obj[:3]]
            return f"[list:{len(obj)} items] sample={sample}"
        return f"{type(obj).__name__}:{repr(obj)[:40]}"
    return {"type":type(data).__name__, "size":len(data) if hasattr(data,"__len__") else 1,
            "preview":summarise(data)}

def load_text_data(text: str) -> dict:
    """Parse space/comma-separated numbers from a string."""
    nums = [float(x) for x in re.findall(r"-?\d+\.?\d*", text)]
    if not nums: return {"error":"No numbers found in text."}
    return {"count":len(nums), "values":nums[:20],
            "stats":describe(nums)}


# ═══════════════════════════════════════════════════
#  SECTION 4 — CORRELATION & REGRESSION
# ═══════════════════════════════════════════════════

def correlation(x: list, y: list) -> float:
    """Pearson correlation coefficient. Range: -1 to +1."""
    if len(x)!=len(y) or len(x)<2: return 0.0
    mx,my=mean(x),mean(y)
    num  =sum((xi-mx)*(yi-my) for xi,yi in zip(x,y))
    denom=math.sqrt(sum((xi-mx)**2 for xi in x)*sum((yi-my)**2 for yi in y))
    return round(num/denom,8) if denom else 0.0

def spearman_correlation(x: list, y: list) -> float:
    """Spearman rank correlation — works on non-linear relationships."""
    def ranks(lst):
        s=sorted(enumerate(lst),key=lambda t:t[1])
        r=[0]*len(lst)
        for rank,(i,_) in enumerate(s,1): r[i]=rank
        return r
    return correlation(ranks(x), ranks(y))

def linear_regression(x: list, y: list) -> dict:
    """Simple linear regression y = mx + b with R²."""
    n=len(x); mx=mean(x); my=mean(y)
    m=sum((xi-mx)*(yi-my) for xi,yi in zip(x,y))/sum((xi-mx)**2 for xi in x)
    b=my-m*mx
    y_pred=[m*xi+b for xi in x]
    ss_res=sum((yi-yp)**2 for yi,yp in zip(y,y_pred))
    ss_tot=sum((yi-my)**2 for yi in y)
    r2=1-ss_res/ss_tot if ss_tot else 0
    return {"slope":round(m,6),"intercept":round(b,6),
            "equation":f"y = {round(m,4)}x + {round(b,4)}",
            "r_squared":round(r2,6),
            "correlation":round(math.sqrt(abs(r2)),6),
            "predictions":[round(m*xi+b,4) for xi in x[:5]]}

def polynomial_regression(x: list, y: list, degree: int=2) -> dict:
    """Fit a polynomial of given degree using least squares."""
    try:
        import numpy as np
        coeffs=np.polyfit(x,y,degree)
        p=np.poly1d(coeffs)
        ss_res=sum((yi-p(xi))**2 for xi,yi in zip(x,y))
        ss_tot=sum((yi-mean(y))**2 for yi in y)
        r2=1-ss_res/ss_tot if ss_tot else 0
        return {"degree":degree,"coefficients":coeffs.tolist(),"r_squared":round(r2,6)}
    except ImportError:
        return {"error":"numpy not installed for polynomial regression."}

def moving_average(data: list, window: int=3) -> list:
    """Simple moving average smoothing."""
    return [round(sum(data[i:i+window])/window,6)
            for i in range(len(data)-window+1)]

def exponential_smoothing(data: list, alpha: float=0.3) -> list:
    """Exponential smoothing — alpha: 0=smooth, 1=raw data."""
    if not data: return []
    result=[data[0]]
    for x in data[1:]:
        result.append(round(alpha*x+(1-alpha)*result[-1],6))
    return result


# ═══════════════════════════════════════════════════
#  SECTION 5 — ANOMALY & PATTERN DETECTION
# ═══════════════════════════════════════════════════

def find_outliers_iqr(data: list) -> dict:
    """IQR-based outlier detection."""
    q1=percentile(data,25); q3=percentile(data,75)
    iqr_val=q3-q1; lo=q1-1.5*iqr_val; hi=q3+1.5*iqr_val
    outliers=[x for x in data if x<lo or x>hi]
    return {"lower_fence":round(lo,4),"upper_fence":round(hi,4),
            "outliers":outliers,"outlier_count":len(outliers),
            "outlier_pct":round(len(outliers)/len(data)*100,2)}

def find_outliers_zscore(data: list, threshold: float=3.0) -> dict:
    """Z-score outlier detection. Default threshold=3 standard deviations."""
    mu=mean(data); s=std_dev(data)
    if s==0: return {"outliers":[],"z_scores":[]}
    z_scores=[abs((x-mu)/s) for x in data]
    outliers=[(data[i],round(z_scores[i],3)) for i in range(len(data)) if z_scores[i]>threshold]
    return {"threshold":threshold,"outliers":outliers,"count":len(outliers)}

def detect_patterns(data: list) -> dict:
    """Detect trends, seasonality, and sequence patterns."""
    if len(data)<3: return {"error":"Need at least 3 data points."}
    diffs=[data[i+1]-data[i] for i in range(len(data)-1)]
    is_growing   =all(d>0 for d in diffs)
    is_shrinking =all(d<0 for d in diffs)
    is_arithmetic=len(set(round(d,6) for d in diffs))==1
    ratios=[]
    is_geometric=False
    if all(data[i]!=0 for i in range(len(data)-1)):
        ratios=[data[i+1]/data[i] for i in range(len(data)-1)]
        is_geometric=len(set(round(r,4) for r in ratios))==1
    # Detect cycles (very basic)
    has_cycle=False
    if len(data)>=6:
        half=len(data)//2
        r=correlation(data[:half],data[half:half*2])
        has_cycle=abs(r)>0.7
    return {
        "trend":          "growing" if is_growing else "shrinking" if is_shrinking else "mixed",
        "is_arithmetic":  is_arithmetic,
        "common_diff":    round(diffs[0],6) if is_arithmetic else None,
        "is_geometric":   is_geometric,
        "common_ratio":   round(ratios[0],6) if is_geometric and ratios else None,
        "possible_cycle": has_cycle,
        "volatility":     round(std_dev(diffs),6) if diffs else 0,
        "outliers":       find_outliers_iqr(data)["outliers"],
    }

def change_point_detection(data: list) -> list:
    """Simple change point detection using sliding window variance."""
    if len(data)<10: return []
    w=max(3,len(data)//10); changes=[]
    for i in range(w,len(data)-w):
        before=data[i-w:i]; after=data[i:i+w]
        if abs(mean(after)-mean(before)) > 2*std_dev(data):
            changes.append({"index":i,"value":data[i],
                            "before_mean":round(mean(before),4),
                            "after_mean":round(mean(after),4)})
    return changes


# ═══════════════════════════════════════════════════
#  SECTION 6 — DATA QUALITY ASSESSMENT
# ═══════════════════════════════════════════════════

def data_quality_report(data: list) -> dict:
    """Assess quality of a numeric dataset."""
    if not data: return {"error":"Empty data."}
    n=len(data)
    nulls   =sum(1 for x in data if x is None or (isinstance(x,float) and math.isnan(x)))
    infs    =sum(1 for x in data if isinstance(x,float) and math.isinf(x))
    clean   =[x for x in data if x is not None and not (isinstance(x,float) and (math.isnan(x) or math.isinf(x)))]
    dupes   =n-len(set(data))
    outliers=find_outliers_iqr(clean)["outlier_count"] if clean else 0
    score   =100 - (nulls/n*30) - (infs/n*20) - (dupes/n*10) - (outliers/n*10)
    return {
        "total_records":   n,
        "missing_nulls":   nulls,
        "infinite_values": infs,
        "duplicates":      dupes,
        "outliers":        outliers,
        "completeness_pct":round((n-nulls)/n*100,2),
        "uniqueness_pct":  round((n-dupes)/n*100,2),
        "quality_score":   round(max(0,score),1),
        "grade":           "A" if score>=90 else "B" if score>=80 else "C" if score>=70 else "D",
    }

DATA_CLEANING_TECHNIQUES = {
    "Missing_Values": {
        "Drop":          "Remove rows/cols with missing values — only if few and random.",
        "Mean_Impute":   "Replace with column mean — good for symmetric distributions.",
        "Median_Impute": "Replace with median — better for skewed data.",
        "Mode_Impute":   "Replace with mode — for categorical data.",
        "Forward_Fill":  "Use previous valid value — good for time series.",
        "Interpolation": "Linear interpolation between known values.",
        "KNN_Impute":    "Use k nearest neighbours — more accurate, computationally heavy.",
    },
    "Outlier_Treatment": {
        "Remove":     "Delete if clearly erroneous (data entry errors).",
        "Cap_Floor":  "Winsorise to percentile bounds (e.g. clip to [1%,99%]).",
        "Transform":  "Log/sqrt transform to reduce outlier influence.",
        "Robust_Stats":"Use median/IQR instead of mean/std — outlier resistant.",
        "Keep":       "Sometimes outliers are real and important — investigate first.",
    },
    "Normalisation": {
        "Min_Max":    "Scale to [0,1]: (x-min)/(max-min)",
        "Z_Score":    "Scale to mean=0, std=1: (x-mean)/std",
        "Robust":     "Scale using median/IQR — outlier resistant.",
        "Log":        "log(x) — compresses large ranges, handles skewed data.",
        "Box_Cox":    "Power transformation that normalises distribution.",
    },
    "Encoding_Categorical": {
        "One_Hot":    "Binary column per category. Good for nominal data.",
        "Label":      "Integer per category. Only for ordinal data.",
        "Target":     "Replace category with target mean. Risk of leakage.",
        "Frequency":  "Replace with occurrence frequency.",
        "Ordinal":    "Ordered integer mapping (small=1, medium=2, large=3).",
    }
}


# ═══════════════════════════════════════════════════
#  SECTION 7 — TIME SERIES
# ═══════════════════════════════════════════════════

def time_series_decompose(data: list) -> dict:
    """Simple time series decomposition: trend + seasonality + residual."""
    n=len(data)
    if n<4: return {"error":"Need at least 4 data points."}
    # Trend via moving average
    w=max(2,n//10)
    trend=moving_average(data,w)
    # Pad trend to match original length
    pad_start=[trend[0]]*((n-len(trend))//2)
    pad_end  =[trend[-1]]*(n-len(trend)-len(pad_start))
    trend_full=pad_start+trend+pad_end
    # Residual
    residual=[round(data[i]-trend_full[i],6) for i in range(n)]
    return {
        "length":       n,
        "trend":        trend_full[:10],
        "trend_direction": "up" if trend_full[-1]>trend_full[0] else "down",
        "residual_std": round(std_dev(residual),6),
        "seasonality_hint": "Use autocorrelation for period detection.",
    }

def autocorrelation(data: list, lag: int=1) -> float:
    """Autocorrelation at given lag."""
    if lag >= len(data): return 0.0
    x=data[:-lag]; y=data[lag:]
    return correlation(x,y)

def detect_seasonality(data: list, max_lag: int=20) -> dict:
    """Find strongest autocorrelation lag — likely seasonal period."""
    lags={lag:abs(autocorrelation(data,lag))
          for lag in range(1,min(max_lag+1,len(data)//2))}
    if not lags: return {"period":None}
    best_lag=max(lags,key=lags.get)
    return {"likely_period":best_lag,
            "autocorrelation":round(lags[best_lag],4),
            "all_lags":{k:round(v,4) for k,v in sorted(lags.items())}}

TIME_SERIES_CONCEPTS = {
    "Stationarity":    "Mean and variance constant over time. Required for many models.",
    "ADF_Test":        "Augmented Dickey-Fuller — tests for stationarity.",
    "Differencing":    "Subtract previous value to make series stationary.",
    "ARIMA":           "AutoRegressive Integrated Moving Average — classic TS model.",
    "SARIMA":          "Seasonal ARIMA — handles seasonal patterns.",
    "Prophet":         "Facebook's forecasting tool — handles holidays and trends easily.",
    "LSTM":            "Long Short-Term Memory neural net — learns long-range dependencies.",
    "Autocorrelation": "Correlation of series with its own past values.",
    "PACF":            "Partial Autocorrelation — used to determine AR order.",
}


# ═══════════════════════════════════════════════════
#  SECTION 8 — TEXT ANALYSIS
# ═══════════════════════════════════════════════════

def analyse_text(text: str) -> dict:
    """Detailed text statistics — no NLP library needed."""
    words    =text.split()
    sentences=[s.strip() for s in re.split(r"[.!?]+",text) if s.strip()]
    paragraphs=[p.strip() for p in text.split("\n\n") if p.strip()]
    unique   =set(w.lower().strip(".,;:\"'()[]") for w in words)
    freq={}
    for w in words:
        w2=w.lower().strip(".,;:\"'()[]")
        if len(w2)>2: freq[w2]=freq.get(w2,0)+1
    top15=sorted(freq.items(),key=lambda x:x[1],reverse=True)[:15]
    avg_sent_len=len(words)/len(sentences) if sentences else 0
    # Readability: Flesch-Kincaid approximation
    syllables=sum(max(1,len(re.findall(r"[aeiou]+",w,re.I))) for w in words)
    fk_score =206.835-1.015*(len(words)/max(len(sentences),1))-84.6*(syllables/max(len(words),1))
    return {
        "char_count":       len(text),
        "word_count":       len(words),
        "unique_words":     len(unique),
        "sentence_count":   len(sentences),
        "paragraph_count":  len(paragraphs),
        "avg_word_length":  round(sum(len(w) for w in words)/max(len(words),1),2),
        "avg_sentence_len": round(avg_sent_len,2),
        "lexical_density":  round(len(unique)/max(len(words),1)*100,2),
        "top_15_words":     dict(top15),
        "flesch_score":     round(fk_score,1),
        "readability":      ("Very Easy" if fk_score>90 else "Easy" if fk_score>80 else
                             "Fairly Easy" if fk_score>70 else "Standard" if fk_score>60 else
                             "Fairly Difficult" if fk_score>50 else "Difficult"),
    }


# ═══════════════════════════════════════════════════
#  SECTION 9 — ML CONCEPTS REFERENCE
# ═══════════════════════════════════════════════════

ML_CONCEPTS = {
    "Supervised_Learning": {
        "definition": "Learn from labelled data — input→output pairs.",
        "algorithms": {
            "Linear_Regression":     "Predict continuous value. Simple, interpretable.",
            "Logistic_Regression":   "Binary/multiclass classification. Probabilistic output.",
            "Decision_Tree":         "Tree of if/else rules. Interpretable, prone to overfitting.",
            "Random_Forest":         "Ensemble of trees. Robust, handles noise well.",
            "Gradient_Boosting":     "Sequential ensemble. XGBoost, LightGBM — top Kaggle models.",
            "SVM":                   "Maximum margin classifier. Good in high dimensions.",
            "KNN":                   "Classify by k nearest neighbours. Simple, no training.",
            "Neural_Network":        "Layers of weighted sums + activations. Universal approximator.",
        }
    },
    "Unsupervised_Learning": {
        "definition": "Find patterns in unlabelled data.",
        "algorithms": {
            "K_Means":       "Partition into k clusters. Fast, requires choosing k.",
            "DBSCAN":        "Density-based clusters. Finds arbitrary shapes, handles noise.",
            "PCA":           "Dimensionality reduction — find axes of maximum variance.",
            "t_SNE":         "Non-linear 2D/3D projection for visualisation.",
            "Autoencoder":   "Neural net that compresses then reconstructs — learns representation.",
            "Isolation_Forest": "Anomaly detection — isolates outliers with random splits.",
        }
    },
    "Model_Evaluation": {
        "Regression_Metrics": {
            "MAE":  "Mean Absolute Error — average absolute difference.",
            "MSE":  "Mean Squared Error — penalises large errors more.",
            "RMSE": "Root MSE — same units as target.",
            "R2":   "R-squared — proportion of variance explained.",
        },
        "Classification_Metrics": {
            "Accuracy":   "Correct / Total — misleading if imbalanced.",
            "Precision":  "True Positives / (TP + FP) — how accurate positive predictions are.",
            "Recall":     "True Positives / (TP + FN) — how many positives caught.",
            "F1":         "Harmonic mean of precision and recall.",
            "AUC_ROC":    "Area under ROC curve — model's discrimination ability.",
            "Confusion_Matrix": "Table of TP, FP, TN, FN counts.",
        },
        "Cross_Validation": "Split data k times into train/test — more reliable than single split.",
    },
    "Overfitting_Underfitting": {
        "Overfitting":   "Model memorises training data — poor on new data. Reduce: regularisation, more data, dropout.",
        "Underfitting":  "Model too simple — poor on both train and test. Fix: more features, complex model.",
        "Bias_Variance": "High bias=underfitting, high variance=overfitting. Goal: low both.",
    },
    "Feature_Engineering": [
        "Create interaction features: price * quantity = revenue.",
        "Bin continuous variables into categories.",
        "Extract date parts: year, month, weekday, hour.",
        "Normalise/standardise numerical features.",
        "Encode categorical variables appropriately.",
        "Remove highly correlated features (correlation > 0.95).",
        "Use domain knowledge to create meaningful features.",
    ]
}


# ═══════════════════════════════════════════════════
#  SECTION 10 — VISUALISATION GUIDANCE
# ═══════════════════════════════════════════════════

VISUALISATION_GUIDE = {
    "Chart_Selection": {
        "Comparison":       "Bar chart, grouped bar, lollipop chart.",
        "Distribution":     "Histogram, box plot, violin plot, KDE plot.",
        "Relationship":     "Scatter plot, bubble chart, heatmap (correlation matrix).",
        "Composition":      "Pie chart (<=5 categories), stacked bar, treemap.",
        "Trend_over_time":  "Line chart, area chart, candlestick (finance).",
        "Geospatial":       "Choropleth map, dot map, heatmap.",
        "Part_to_whole":    "Waffle chart, stacked 100% bar.",
        "Ranking":          "Horizontal bar chart, slope chart.",
    },
    "Best_Practices": [
        "Start y-axis at zero for bar charts.",
        "Use colour meaningfully — not just decoratively.",
        "Label axes, include units.",
        "Add a clear, descriptive title.",
        "Reduce chart junk — no 3D, no unnecessary gridlines.",
        "Use colour-blind friendly palettes (ColorBrewer, Viridis).",
        "Show confidence intervals on estimates.",
        "Annotate interesting data points.",
        "Keep it simple — one main message per chart.",
    ],
    "Python_Libraries": {
        "matplotlib":  "Low-level, full control. Good for publication-quality figures.",
        "seaborn":     "High-level statistical plots. Beautiful defaults.",
        "plotly":      "Interactive charts. Great for dashboards.",
        "altair":      "Declarative, grammar of graphics. Clean API.",
        "bokeh":       "Interactive browser-based visualisation.",
        "folium":      "Geographic maps with Leaflet.js.",
    }
}

def save_chart(data: list, title: str="Data", output: str="chart.png"):
    """Save a simple line chart. Requires matplotlib."""
    try:
        import matplotlib.pyplot as plt
        fig, axes = plt.subplots(1, 2, figsize=(12,4))
        axes[0].plot(data, marker="o", linewidth=1.5, markersize=3, color="#2563eb")
        axes[0].set_title(f"{title} — Line")
        axes[0].grid(True, alpha=0.3)
        axes[1].hist(data, bins="auto", color="#10b981", edgecolor="white")
        axes[1].set_title(f"{title} — Distribution")
        axes[1].grid(True, alpha=0.3)
        plt.tight_layout()
        plt.savefig(output, dpi=150)
        plt.close()
        return f"Chart saved: {output}"
    except ImportError:
        return "matplotlib not installed. Run: pip install matplotlib"


# ═══════════════════════════════════════════════════
#  MAIN RUN FUNCTION
# ═══════════════════════════════════════════════════

def run(query: str) -> str:
    q=query.lower()

    if "csv" in q:
        m=re.search(r"[\w/\\.]+\.csv",query)
        if m: return json.dumps(load_csv(m.group()),indent=2)
        return "Provide a CSV path: 'analyse mydata.csv'"

    if "json" in q:
        m=re.search(r"[\w/\\.]+\.json",query)
        if m: return json.dumps(load_json(m.group()),indent=2)

    if "text" in q or "analyse this" in q:
        m=re.search(r'"(.*?)"',query,re.DOTALL)
        if m: return json.dumps(analyse_text(m.group(1)),indent=2)

    if "outlier" in q:
        nums=re.findall(r"-?\d+\.?\d*",query)
        if len(nums)>3:
            data=[float(x) for x in nums]
            return json.dumps(find_outliers_iqr(data),indent=2)

    if "pattern" in q or "trend" in q:
        nums=re.findall(r"-?\d+\.?\d*",query)
        if len(nums)>3:
            return json.dumps(detect_patterns([float(x) for x in nums]),indent=2)

    if "machine learning" in q or "ml" in q:
        return json.dumps(list(ML_CONCEPTS["Supervised_Learning"]["algorithms"].keys()),indent=2)

    if "chart" in q or "visuali" in q:
        return json.dumps(VISUALISATION_GUIDE["Chart_Selection"],indent=2)

    if "clean" in q or "missing" in q:
        return json.dumps(DATA_CLEANING_TECHNIQUES["Missing_Values"],indent=2)

    if "hypothesis" in q or "p-value" in q or "p value" in q:
        return json.dumps(INFERENTIAL_STATS["Hypothesis_Testing"],indent=2)

    if "time series" in q:
        return json.dumps(TIME_SERIES_CONCEPTS,indent=2)

    return ("Data analysis skill ready. Try:\n"
            "  • 'analyse myfile.csv'\n"
            "  • 'analyse this text: \"your text\"'\n"
            "  • 'find outliers in 1 2 3 100 4 5'\n"
            "  • 'detect pattern in 1 2 4 8 16'\n"
            "  • 'machine learning algorithms'\n"
            "  • 'chart selection guide'\n"
            "  • 'data cleaning missing values'\n"
            "  • 'hypothesis testing'\n"
            "  • 'time series concepts'")


if __name__ == "__main__":
    data=[2,4,4,4,5,5,7,9,12,45,3,6,1,8,100]
    print("=== Describe ===")
    print(json.dumps(describe(data),indent=2))
    print("\n=== Outliers ===")
    print(json.dumps(find_outliers_iqr(data),indent=2))
    print("\n=== Pattern ===")
    print(json.dumps(detect_patterns([1,2,4,8,16,32]),indent=2))
    print("\n=== Quality ===")
    print(json.dumps(data_quality_report(data),indent=2))
    print("\n=== Regression ===")
    print(linear_regression([1,2,3,4,5],[2,4,5,4,5]))

# ═══════════════════════════════════════════════════
#  SECTION 11 — ADVANCED STATISTICS
# ═══════════════════════════════════════════════════

def chi_square_stat(observed: list, expected: list) -> dict:
    """Chi-square goodness-of-fit statistic."""
    if len(observed) != len(expected):
        return {"error": "Lists must be same length."}
    chi2 = sum((o - e)**2 / e for o, e in zip(observed, expected) if e > 0)
    df   = len(observed) - 1
    return {
        "chi2_statistic": round(chi2, 6),
        "degrees_of_freedom": df,
        "interpretation": (
            "Strong evidence against null hypothesis" if chi2 > 10 else
            "Moderate evidence"                       if chi2 > 5  else
            "Weak evidence — null hypothesis plausible"
        )
    }

def t_statistic(sample1: list, sample2: list) -> dict:
    """Independent samples t-statistic."""
    n1, n2   = len(sample1), len(sample2)
    m1, m2   = mean(sample1), mean(sample2)
    s1, s2   = variance(sample1), variance(sample2)
    se       = math.sqrt(s1/n1 + s2/n2)
    t        = (m1 - m2) / se if se else 0
    df       = n1 + n2 - 2
    return {
        "t_statistic":   round(t, 6),
        "degrees_of_freedom": df,
        "mean_diff":     round(m1 - m2, 6),
        "group1_mean":   round(m1, 6),
        "group2_mean":   round(m2, 6),
        "interpretation": (
            "Likely significant difference (|t| > 2)" if abs(t) > 2 else
            "Borderline"                               if abs(t) > 1.5 else
            "No strong evidence of difference"
        )
    }

def cohens_d(sample1: list, sample2: list) -> dict:
    """Cohen's d effect size."""
    m1, m2   = mean(sample1), mean(sample2)
    pooled_s = math.sqrt((variance(sample1) + variance(sample2)) / 2)
    d        = (m1 - m2) / pooled_s if pooled_s else 0
    return {
        "cohens_d":       round(d, 6),
        "effect_size":   (
            "Large"  if abs(d) >= 0.8 else
            "Medium" if abs(d) >= 0.5 else
            "Small"  if abs(d) >= 0.2 else
            "Negligible"
        ),
        "interpretation": "Standardised difference between group means."
    }

def bootstrap_confidence_interval(data: list, statistic_fn,
                                   n_bootstrap: int = 1000,
                                   confidence: float = 0.95) -> dict:
    """Non-parametric bootstrap confidence interval."""
    import random
    n       = len(data)
    samples = [statistic_fn(random.choices(data, k=n)) for _ in range(n_bootstrap)]
    samples.sort()
    alpha   = (1 - confidence) / 2
    lo_idx  = int(alpha * n_bootstrap)
    hi_idx  = int((1 - alpha) * n_bootstrap)
    return {
        "statistic":    round(statistic_fn(data), 6),
        "ci_lower":     round(samples[lo_idx], 6),
        "ci_upper":     round(samples[hi_idx], 6),
        "confidence":   f"{int(confidence*100)}%",
        "n_bootstrap":  n_bootstrap,
    }

ADVANCED_STATS_REFERENCE = {
    "Distributions": {
        "Normal":      "Bell curve. Mean=median=mode. 68-95-99.7 rule.",
        "Binomial":    "k successes in n trials. P(X=k)=C(n,k)p^k(1-p)^(n-k).",
        "Poisson":     "Events in fixed interval. P(X=k)=λ^k·e^(-λ)/k!",
        "Exponential": "Time between Poisson events. P(X>x)=e^(-λx).",
        "Uniform":     "All values equally likely. f(x)=1/(b-a).",
        "Beta":        "Probability of probability. Used in Bayesian inference.",
        "Gamma":       "Generalises exponential. Sum of exponentials.",
        "Chi_Square":  "Sum of squared standard normals. Used in hypothesis tests.",
        "t_dist":      "Like normal but heavier tails. Used with small samples.",
        "F_dist":      "Ratio of chi-square distributions. Used in ANOVA.",
        "Log_Normal":  "Log of variable is normal. Models prices, sizes.",
        "Weibull":     "Reliability/survival analysis. Models time to failure.",
        "Pareto":      "80/20 rule distribution. Heavy tail.",
    },
    "Bayesian_Basics": {
        "Prior":       "Belief before observing data: P(H).",
        "Likelihood":  "Probability of data given hypothesis: P(D|H).",
        "Posterior":   "Updated belief after data: P(H|D) ∝ P(D|H)·P(H).",
        "Evidence":    "Normalising constant: P(D) = Σ P(D|H)·P(H).",
        "Bayes_Factor":"Ratio of likelihoods — how much data updates belief.",
        "Conjugate":   "Prior and posterior in same family — analytical solution.",
        "MCMC":        "Markov Chain Monte Carlo — sample from complex posteriors.",
    },
    "Dimensionality_Reduction": {
        "PCA":   "Principal Component Analysis — linear projection to max-variance axes.",
        "t_SNE": "Non-linear 2D/3D projection — preserves local structure. Slow.",
        "UMAP":  "Faster than t-SNE. Preserves global structure better.",
        "LDA":   "Linear Discriminant Analysis — supervised, maximises class separation.",
        "NMF":   "Non-negative Matrix Factorisation — parts-based decomposition.",
        "ICA":   "Independent Component Analysis — separates mixed signals.",
        "SVD":   "Singular Value Decomposition — basis of PCA. Used in recommenders.",
    },
    "Sampling_Methods": {
        "Simple_Random":    "Every element equally likely. Use random.sample().",
        "Stratified":       "Sample proportionally from each subgroup.",
        "Cluster":          "Sample whole clusters randomly.",
        "Systematic":       "Every nth element. Simple, may miss patterns.",
        "Convenience":      "Whoever is available. High bias risk.",
        "Reservoir":        "Stream sampling — uniformly sample k from n unknown items.",
        "Importance":       "Weight samples by their importance. Used in MCMC, RL.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 12 — PANDAS REFERENCE (KNOWLEDGE)
# ═══════════════════════════════════════════════════

PANDAS_REFERENCE = {
    "Loading_Data": {
        "CSV":     "pd.read_csv('file.csv', parse_dates=['date'], index_col='id')",
        "Excel":   "pd.read_excel('file.xlsx', sheet_name='Sheet1')",
        "JSON":    "pd.read_json('file.json')",
        "SQL":     "pd.read_sql('SELECT * FROM t', con=engine)",
        "Parquet": "pd.read_parquet('file.parquet')  # fast columnar format",
        "Clipboard":"pd.read_clipboard()  # paste from spreadsheet",
    },
    "Exploration": {
        "Shape":       "df.shape  # (rows, cols)",
        "Info":        "df.info()  # dtypes, nulls",
        "Describe":    "df.describe(include='all')  # stats",
        "Head_Tail":   "df.head(10), df.tail(10)",
        "Nulls":       "df.isnull().sum()  # count per column",
        "Dtypes":      "df.dtypes",
        "Unique":      "df['col'].nunique(), df['col'].value_counts()",
        "Duplicates":  "df.duplicated().sum()",
        "Correlation": "df.corr()  # correlation matrix",
    },
    "Selection": {
        "Column":      "df['col'] or df.col",
        "Columns":     "df[['a','b','c']]",
        "Row_loc":     "df.loc[index_label]  # label-based",
        "Row_iloc":    "df.iloc[0]  # position-based",
        "Filter":      "df[df['age'] > 30]",
        "Multi_filter":"df[(df['age']>30) & (df['city']=='NYC')]",
        "isin":        "df[df['cat'].isin(['A','B'])]",
        "query":       "df.query('age > 30 and city == \"NYC\"')",
        "String":      "df[df['name'].str.contains('Smith', na=False)]",
    },
    "Transformations": {
        "Apply":       "df['col'].apply(lambda x: x*2)",
        "Map":         "df['col'].map({'a':1,'b':2})",
        "Assign":      "df.assign(new_col=df['a']+df['b'])",
        "Rename":      "df.rename(columns={'old':'new'})",
        "Fillna":      "df.fillna(0) or df['col'].fillna(df['col'].mean())",
        "Dropna":      "df.dropna(subset=['col'])  # drop rows with null in col",
        "Replace":     "df.replace({'yes':1,'no':0})",
        "Astype":      "df['col'].astype('int64')",
        "Clip":        "df['col'].clip(lower=0, upper=100)",
        "Cut":         "pd.cut(df['age'], bins=[0,18,65,100], labels=['young','adult','senior'])",
    },
    "Aggregation": {
        "GroupBy":     "df.groupby('category')['value'].mean()",
        "MultiAgg":    "df.groupby('cat').agg({'a':'mean','b':'sum','c':'count'})",
        "Pivot":       "df.pivot_table(index='date',columns='cat',values='val',aggfunc='sum')",
        "Crosstab":    "pd.crosstab(df['gender'],df['response'])",
        "Resample":    "df.set_index('date').resample('M').sum()  # monthly",
        "Rolling":     "df['val'].rolling(window=7).mean()  # 7-day MA",
        "Expanding":   "df['val'].expanding().mean()  # cumulative mean",
        "Transform":   "df.groupby('cat')['val'].transform('mean')  # fill group mean",
    },
    "Merging": {
        "Merge":       "pd.merge(left, right, on='id', how='left')",
        "Concat":      "pd.concat([df1, df2], axis=0, ignore_index=True)",
        "Join":        "df1.join(df2, on='key')  # index-based",
        "How_options": "inner, left, right, outer",
    },
    "Performance_Tips": [
        "Use .loc/.iloc instead of chained indexing (avoid SettingWithCopyWarning).",
        "Use vectorised operations — avoid .apply() loops where possible.",
        "Use categorical dtype for string columns with limited values.",
        "Use int32/float32 instead of int64/float64 to halve memory.",
        "Use .query() for readable filtering — often faster than boolean indexing.",
        "Use pd.read_csv(usecols=[...]) to load only needed columns.",
        "Use chunking for large files: pd.read_csv(..., chunksize=10000).",
        "Consider Polars or Dask for very large datasets.",
    ]
}

# ═══════════════════════════════════════════════════
#  SECTION 13 — MACHINE LEARNING ALGORITHMS (DEEP)
# ═══════════════════════════════════════════════════

ML_ALGORITHMS_DEEP = {
    "Linear_Regression": {
        "equation":     "y = Xβ + ε",
        "assumptions":  ["Linearity","Independence","Homoscedasticity","Normality of residuals"],
        "fit":          "Ordinary Least Squares — minimise sum of squared residuals.",
        "regularisation":{
            "Ridge_L2":  "Shrinks coefficients — handles multicollinearity.",
            "Lasso_L1":  "Zeros out coefficients — automatic feature selection.",
            "ElasticNet":"Combines L1 and L2.",
        },
        "metrics":      ["MSE","RMSE","MAE","R²","Adjusted R²"],
    },
    "Decision_Trees": {
        "splitting_criteria":{"Classification":["Gini impurity","Entropy/Information Gain"],
                              "Regression":["MSE","MAE"]},
        "hyperparameters":   ["max_depth","min_samples_split","min_samples_leaf","max_features"],
        "pros":  ["Interpretable","No scaling needed","Handles mixed types"],
        "cons":  ["Overfits easily","Unstable — small data changes alter tree","Biased to frequent classes"],
    },
    "Random_Forest": {
        "mechanism":    "Bootstrap + random feature subset per split. Average predictions.",
        "key_params":   ["n_estimators (100-500)","max_depth","max_features (sqrt for clf)"],
        "feature_importance": "Mean decrease in impurity across trees.",
        "out_of_bag":   "~37% of data not in each bootstrap — free validation estimate.",
        "pros":  ["Robust","Low variance","Feature importance","Handles missing values"],
        "cons":  ["Not interpretable","Memory heavy","Slow to predict with many trees"],
    },
    "Gradient_Boosting": {
        "mechanism":    "Sequential: each tree fits residuals of previous ensemble.",
        "implementations":{"XGBoost":"Regularised, parallel, column subsampling.",
                           "LightGBM":"Leaf-wise growth, faster on large data.",
                           "CatBoost":"Handles categoricals natively, symmetric trees."},
        "key_params":   ["learning_rate (0.01-0.3)","n_estimators","max_depth (3-8)","subsample"],
        "early_stopping":"Use eval set to stop when validation score plateaus.",
    },
    "Neural_Networks": {
        "architecture": "Input → Hidden layers (ReLU) → Output (Softmax/Sigmoid/Linear)",
        "activations":  {"ReLU":"f(x)=max(0,x). Default hidden layers.",
                         "Leaky_ReLU":"f(x)=max(0.01x,x). Prevents dying ReLU.",
                         "Sigmoid":"f(x)=1/(1+e^-x). Binary output.",
                         "Softmax":"Multi-class probabilities. Sum to 1.",
                         "Tanh":"f(x)=(e^x-e^-x)/(e^x+e^-x). Range -1 to 1.",
                         "GELU":"Used in transformers. Smooth approximation of ReLU."},
        "optimisers":   {"SGD":"Stochastic Gradient Descent. Basic.",
                         "Adam":"Adaptive. Most popular default.",
                         "AdamW":"Adam + weight decay. Better generalisation.",
                         "RMSprop":"Adaptive. Good for RNNs."},
        "regularisation":{"Dropout":"Randomly zero activations during training.",
                          "BatchNorm":"Normalise layer inputs. Faster convergence.",
                          "Weight_Decay":"L2 penalty on weights.",
                          "Early_Stopping":"Stop when validation loss stops improving."},
    },
    "Clustering": {
        "K_Means": {
            "algorithm": "Assign to nearest centroid, recompute centroid. Repeat.",
            "choosing_k":"Elbow method, silhouette score.",
            "limitations":"Assumes spherical clusters, sensitive to outliers.",
        },
        "DBSCAN": {
            "algorithm": "Density-connected clusters. Core points, border points, noise.",
            "params":    "eps (neighbourhood radius), min_samples (core threshold).",
            "strengths": "Arbitrary shapes, detects outliers, no k needed.",
        },
        "Hierarchical": {
            "types":   "Agglomerative (bottom-up), Divisive (top-down).",
            "linkage": "Single, complete, average, Ward.",
            "output":  "Dendrogram — cut at desired level for k clusters.",
        },
        "Evaluation": {
            "Silhouette":     "Score -1 to 1. Measures cohesion vs separation.",
            "Davies_Bouldin": "Lower is better. Ratio of within to between cluster distance.",
            "Calinski_Harabasz":"Higher is better. Ratio of between to within scatter.",
        }
    },
    "Model_Selection": {
        "Bias_Variance": "High bias=underfit, high variance=overfit. Tune complexity.",
        "Cross_Validation":"k-fold, stratified k-fold, time-series CV, leave-one-out.",
        "Hyperparameter_Tuning":{
            "Grid_Search":   "Exhaustive. Small search space.",
            "Random_Search": "Sample randomly. Faster, often as good.",
            "Bayesian_Opt":  "Model the objective. Most efficient. Optuna, Hyperopt.",
            "Successive_Halving":"Eliminate poor configs early. Faster.",
        },
        "Ensemble_Methods":{
            "Bagging":   "Train on bootstrap samples. Reduces variance (Random Forest).",
            "Boosting":  "Sequential correction. Reduces bias (XGBoost, AdaBoost).",
            "Stacking":  "Meta-learner trained on base model predictions.",
            "Blending":  "Weighted average of predictions.",
            "Voting":    "Majority vote (classification) or mean (regression).",
        }
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 14 — SQL ADVANCED PATTERNS
# ═══════════════════════════════════════════════════

SQL_ADVANCED = {
    "Window_Functions": {
        "description": "Calculations across rows related to current row without collapsing.",
        "syntax":      "function() OVER (PARTITION BY col ORDER BY col ROWS/RANGE frame)",
        "functions": {
            "ROW_NUMBER()":  "Unique sequential number per partition.",
            "RANK()":        "Rank with gaps for ties.",
            "DENSE_RANK()":  "Rank without gaps.",
            "NTILE(n)":      "Divide into n buckets.",
            "LAG(col,n)":    "Access previous row value.",
            "LEAD(col,n)":   "Access next row value.",
            "FIRST_VALUE()": "First value in window.",
            "LAST_VALUE()":  "Last value in window.",
            "SUM() OVER":    "Running total.",
            "AVG() OVER":    "Moving average.",
            "PERCENT_RANK()":"Relative rank 0-1.",
            "CUME_DIST()":   "Cumulative distribution.",
        },
        "examples": {
            "running_total":  "SUM(amount) OVER (ORDER BY date ROWS UNBOUNDED PRECEDING)",
            "7day_avg":       "AVG(val) OVER (ORDER BY date ROWS 6 PRECEDING)",
            "rank_per_group": "RANK() OVER (PARTITION BY dept ORDER BY salary DESC)",
            "pct_of_total":   "amount / SUM(amount) OVER () * 100",
            "yoy_change":     "val - LAG(val,12) OVER (ORDER BY month)",
        }
    },
    "CTEs_and_Recursive": {
        "basic_cte": """
WITH monthly_sales AS (
    SELECT DATE_TRUNC('month', order_date) AS month,
           SUM(amount) AS total
    FROM orders GROUP BY 1
)
SELECT month, total,
       total - LAG(total) OVER (ORDER BY month) AS change
FROM monthly_sales;
""",
        "recursive_cte": """
-- Hierarchy traversal (org chart, category tree)
WITH RECURSIVE subordinates AS (
    SELECT id, name, manager_id, 0 AS level
    FROM employees WHERE manager_id IS NULL   -- root
    UNION ALL
    SELECT e.id, e.name, e.manager_id, s.level + 1
    FROM employees e
    JOIN subordinates s ON e.manager_id = s.id
)
SELECT * FROM subordinates ORDER BY level;
""",
    },
    "Performance_Patterns": {
        "Index_Only_Scan":  "Covering index — query answered from index without table access.",
        "Partial_Index":    "CREATE INDEX idx ON t(col) WHERE status='active';",
        "Expression_Index": "CREATE INDEX idx ON t(LOWER(email));",
        "BRIN_Index":       "Block Range Index — huge tables sorted by insertion order (time series).",
        "GIN_Index":        "Generalised Inverted — full-text search, arrays, JSONB.",
        "GiST_Index":       "Geometric data, range types, PostGIS.",
        "Parallel_Query":   "SET max_parallel_workers_per_gather = 4;",
        "Materialised_View":"Precomputed query result — refresh on schedule.",
    },
    "JSON_in_SQL": {
        "PostgreSQL": {
            "Access":   "data->'key'  (returns JSON) or data->>'key' (returns text)",
            "Path":     "data#>'{a,b}' or data#>>'{a,b}'",
            "Contains": "data @> '{\"role\":\"admin\"}'",
            "Update":   "jsonb_set(data, '{key}', '\"value\"')",
            "Expand":   "jsonb_each(data), jsonb_array_elements(data->'items')",
            "Index":    "CREATE INDEX idx ON t USING GIN(data);",
        }
    },
    "Transactions_and_Isolation": {
        "Isolation_Levels": {
            "Read_Uncommitted": "Dirty reads possible. Fastest.",
            "Read_Committed":   "Default in PostgreSQL/Oracle. No dirty reads.",
            "Repeatable_Read":  "Same rows read twice give same result.",
            "Serializable":     "Strongest. Equivalent to sequential execution.",
        },
        "Concurrency_Problems": {
            "Dirty_Read":       "Read uncommitted data that may be rolled back.",
            "Non_Repeatable":   "Same row read twice gives different result.",
            "Phantom_Read":     "Range query returns different rows on second execution.",
            "Lost_Update":      "Two txns update same row — one change lost.",
        },
        "Locking": {
            "Optimistic":  "Check for conflict at commit. Good for low-contention.",
            "Pessimistic": "Lock before read. SELECT FOR UPDATE.",
            "MVCC":        "Multi-Version Concurrency Control — readers don't block writers.",
        }
    }
}

