/**
 * ═══════════════════════════════════════════════════════════════
 * ZEARN AI — LIVE WEB CRAWLER & PLATFORM INTEGRATOR
 * Crawls MUI, GitHub, MDN, npm, Stack Overflow, and more
 * Extracts code templates, docs, and examples in real-time
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 * ═══════════════════════════════════════════════════════════════
 */

import { getPool } from './db.js';

// Shared pool (fixes connection exhaustion — see db.js header).
// 'pool' kept as the local name so every pool.query(...) call
// below this line works unchanged.
const pool = getPool();

// ── Platform registry ─────────────────────────────────────────
export const PLATFORMS = {

  mui: {
    name: 'Material UI (MUI)',
    baseUrl: 'https://mui.com',
    searchUrl: 'https://mui.com/material-ui/react-{component}/',
    docsUrl: 'https://mui.com/material-ui/',
    category: 'ui-library',
    language: 'React/TypeScript',
    triggers: ['mui', 'material ui', 'material-ui', 'react component', 'button', 'dialog', 'table', 'form', 'textfield', 'select', 'chip', 'card', 'drawer', 'modal', 'snackbar', 'tooltip', 'autocomplete'],
    crawlTargets: [
      'https://mui.com/material-ui/react-button/',
      'https://mui.com/material-ui/react-text-field/',
      'https://mui.com/material-ui/react-table/',
      'https://mui.com/material-ui/react-dialog/',
      'https://mui.com/material-ui/react-select/',
      'https://mui.com/material-ui/react-autocomplete/',
      'https://mui.com/material-ui/react-form/',
      'https://mui.com/material-ui/react-grid/',
      'https://mui.com/material-ui/react-card/',
      'https://mui.com/material-ui/react-chip/',
    ]
  },

  github: {
    name: 'GitHub',
    baseUrl: 'https://api.github.com',
    searchUrl: 'https://api.github.com/search/repositories?q={query}&sort=stars&per_page=5',
    codeSearchUrl: 'https://api.github.com/search/code?q={query}+language:{lang}&per_page=5',
    category: 'code-repository',
    triggers: ['github', 'repository', 'open source', 'npm package', 'library', 'framework', 'starter', 'boilerplate', 'template'],
    headers: {
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': 'ZearnAI/3.0 (Mugumya Zeal Uganda)',
    }
  },

  mdn: {
    name: 'MDN Web Docs',
    baseUrl: 'https://developer.mozilla.org',
    searchUrl: 'https://developer.mozilla.org/api/v1/search?q={query}&locale=en-US&size=5',
    category: 'web-docs',
    language: 'JavaScript/CSS/HTML',
    triggers: ['mdn', 'javascript', 'css', 'html', 'web api', 'fetch', 'promise', 'async', 'dom', 'event', 'flexbox', 'grid'],
  },

  npm: {
    name: 'npm Registry',
    baseUrl: 'https://registry.npmjs.org',
    searchUrl: 'https://registry.npmjs.org/-/v1/search?text={query}&size=5',
    category: 'package-registry',
    triggers: ['npm', 'package', 'install', 'library', 'module', 'dependency'],
  },

  stackoverflow: {
    name: 'Stack Overflow',
    baseUrl: 'https://api.stackexchange.com/2.3',
    searchUrl: 'https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q={query}&site=stackoverflow&filter=!nNPvSNdWme&pagesize=5',
    category: 'qa',
    triggers: ['how to', 'error', 'bug', 'fix', 'why does', 'not working', 'exception', 'stackoverflow'],
  },

  devdocs: {
    name: 'DevDocs',
    baseUrl: 'https://devdocs.io',
    category: 'docs',
    triggers: ['documentation', 'api reference', 'docs'],
  },

  duckduckgo: {
    name: 'DuckDuckGo',
    searchUrl: 'https://api.duckduckgo.com/?q={query}&format=json&no_html=1',
    category: 'search',
    triggers: ['search', 'find', 'look up', 'latest', 'news', 'current'],
  },

  wikipedia: {
    name: 'Wikipedia',
    searchUrl: 'https://en.wikipedia.org/api/rest_v1/page/summary/{query}',
    category: 'encyclopedia',
    triggers: ['what is', 'explain', 'definition', 'history', 'overview'],
  },
};

// ── Setup crawl tables ────────────────────────────────────────
export async function setupCrawlTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS crawl_cache (
      id SERIAL PRIMARY KEY,
      url TEXT NOT NULL UNIQUE,
      platform TEXT,
      content TEXT,
      code_snippets TEXT[],
      crawled_at TIMESTAMPTZ DEFAULT NOW(),
      expires_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '24 hours',
      hit_count INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS platform_knowledge (
      id SERIAL PRIMARY KEY,
      platform TEXT NOT NULL,
      component TEXT,
      code_template TEXT NOT NULL,
      description TEXT,
      tags TEXT[],
      language TEXT DEFAULT 'javascript',
      source_url TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_crawl_url ON crawl_cache(url);
    CREATE INDEX IF NOT EXISTS idx_crawl_platform ON crawl_cache(platform);
    CREATE INDEX IF NOT EXISTS idx_pk_platform ON platform_knowledge(platform);
    CREATE INDEX IF NOT EXISTS idx_pk_tags ON platform_knowledge USING GIN(tags);
  `).catch(e => console.error('[Crawler] Table setup:', e.message));
  console.log('✅ Crawler tables ready');
}

// ── Core fetch with caching ───────────────────────────────────
async function cachedFetch(url, options = {}, platform = 'unknown') {
  // Check cache first
  try {
    const cached = await pool.query(
      `SELECT content FROM crawl_cache
       WHERE url = $1 AND expires_at > NOW()`,
      [url]
    );
    if (cached.rows.length) {
      await pool.query(
        'UPDATE crawl_cache SET hit_count = hit_count + 1 WHERE url = $1',
        [url]
      );
      return { cached: true, content: cached.rows[0].content };
    }
  } catch {}

  // Fetch fresh
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'ZearnAI/3.0 (Mugumya Zeal Uganda zearn.ai)',
        'Accept': 'application/json, text/html',
        ...options.headers,
      },
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) return { error: `HTTP ${res.status}`, content: '' };

    const contentType = res.headers.get('content-type') || '';
    const content = contentType.includes('json')
      ? JSON.stringify(await res.json())
      : await res.text();

    // Cache the result
    await pool.query(
      `INSERT INTO crawl_cache (url, platform, content, expires_at)
       VALUES ($1, $2, $3, NOW() + INTERVAL '6 hours')
       ON CONFLICT (url) DO UPDATE
       SET content = $3, crawled_at = NOW(), expires_at = NOW() + INTERVAL '6 hours'`,
      [url, platform, content.slice(0, 50000)]
    ).catch(() => {});

    return { cached: false, content: content.slice(0, 50000) };
  } catch (e) {
    return { error: e.message, content: '' };
  }
}

// ── Platform-specific crawlers ────────────────────────────────

// GitHub search
export async function searchGitHub(query, language = '') {
  const q = encodeURIComponent(query);
  const langFilter = language ? `+language:${language}` : '';
  const url = `https://api.github.com/search/repositories?q=${q}${langFilter}&sort=stars&per_page=5`;

  const result = await cachedFetch(url, {
    headers: {
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': 'ZearnAI/3.0',
    }
  }, 'github');

  if (result.error || !result.content) return [];

  try {
    const data = JSON.parse(result.content);
    return (data.items || []).map(repo => ({
      name: repo.full_name,
      description: repo.description,
      stars: repo.stargazers_count,
      language: repo.language,
      url: repo.html_url,
      topics: repo.topics,
    }));
  } catch { return []; }
}

// npm search
export async function searchNPM(query) {
  const url = `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(query)}&size=5`;
  const result = await cachedFetch(url, {}, 'npm');
  if (result.error || !result.content) return [];

  try {
    const data = JSON.parse(result.content);
    return (data.objects || []).map(obj => ({
      name: obj.package.name,
      description: obj.package.description,
      version: obj.package.version,
      keywords: obj.package.keywords,
      url: `https://www.npmjs.com/package/${obj.package.name}`,
      weeklyDownloads: obj.downloads?.weekly,
    }));
  } catch { return []; }
}

// MDN docs search
export async function searchMDN(query) {
  const url = `https://developer.mozilla.org/api/v1/search?q=${encodeURIComponent(query)}&locale=en-US&size=5`;
  const result = await cachedFetch(url, {}, 'mdn');
  if (result.error || !result.content) return [];

  try {
    const data = JSON.parse(result.content);
    return (data.documents || []).map(doc => ({
      title: doc.title,
      summary: doc.summary,
      url: `https://developer.mozilla.org${doc.mdn_url}`,
      breadcrumb: doc.breadcrumbs?.map(b => b.title).join(' > '),
    }));
  } catch { return []; }
}

// DuckDuckGo search (general web)
export async function searchWeb(query) {
  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1`;
  const result = await cachedFetch(url, {}, 'duckduckgo');
  if (result.error || !result.content) return { abstract: '', relatedTopics: [] };

  try {
    const data = JSON.parse(result.content);
    return {
      abstract: data.AbstractText || '',
      abstractURL: data.AbstractURL || '',
      abstractSource: data.AbstractSource || '',
      relatedTopics: (data.RelatedTopics || [])
        .filter(t => t.Text)
        .slice(0, 5)
        .map(t => ({ text: t.Text, url: t.FirstURL })),
    };
  } catch { return { abstract: '', relatedTopics: [] }; }
}

// Wikipedia
export async function searchWikipedia(topic) {
  const searchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(topic)}&limit=1&namespace=0&format=json`;
  const search = await cachedFetch(searchUrl, {}, 'wikipedia');
  let title = '';
  if (!search.error && search.content) {
    try { title = JSON.parse(search.content)?.[1]?.[0] || ''; } catch {}
  }
  const page = title || String(topic || '').trim();
  if (!page) return null;
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(page)}`;
  const result = await cachedFetch(url, {}, 'wikipedia');
  if (result.error || !result.content) return null;

  try {
    const data = JSON.parse(result.content);
    return {
      title: data.title,
      extract: data.extract,
      url: data.content_urls?.desktop?.page,
    };
  } catch { return null; }
}

// ── Main: Detect platform from message & fetch context ────────
export async function fetchLivePlatformContext(message, callAI) {
  const msg = message.toLowerCase();
  const results = {};

  // Parallel fetch from detected platforms
  const fetches = [];

  // MUI detection
  if (/mui|material.?ui|react.?component|button|textfield|dialog|autocomplete|datatable/i.test(message)) {
    fetches.push(
      searchNPM('@mui/material').then(pkgs => {
        results.mui_packages = pkgs.slice(0, 3);
      }),
      searchGitHub('mui material-ui react', 'TypeScript').then(repos => {
        results.mui_repos = repos.slice(0, 2);
      })
    );
  }

  // GitHub search
  if (/github|repository|open.?source|boilerplate|starter.?kit|template/i.test(message)) {
    const searchTerm = message.replace(/github|repository|open source/gi, '').trim().slice(0, 50);
    fetches.push(
      searchGitHub(searchTerm).then(repos => {
        results.github_repos = repos;
      })
    );
  }

  // npm package search
  if (/npm|package|install|library|module/i.test(message)) {
    const pkg = message.match(/(?:install|npm|package)\s+([a-z@][a-z0-9/-]+)/i)?.[1] || message.slice(0, 40);
    fetches.push(
      searchNPM(pkg).then(pkgs => {
        results.npm_packages = pkgs;
      })
    );
  }

  // MDN for web standards
  if (/javascript|css|html|web api|fetch api|promise|async await|dom|event listener|flexbox|grid|css grid/i.test(message)) {
    const topic = message.slice(0, 60);
    fetches.push(
      searchMDN(topic).then(docs => {
        results.mdn_docs = docs.slice(0, 3);
      })
    );
  }

  // General web search for anything unknown
  if (!fetches.length || /latest|current|news|release|version|update/i.test(message)) {
    fetches.push(
      searchWeb(message.slice(0, 100)).then(web => {
        results.web_search = web;
      }),
      searchWikipedia(message.slice(0, 80)).then(wiki => {
        if (wiki?.extract) results.wikipedia = wiki;
      })
    );
  }

  // Run all fetches in parallel
  await Promise.allSettled(fetches);

  // Build context string for AI
  let context = '';

  if (results.mui_packages?.length) {
    context += `\n[LIVE MUI PACKAGES]\n`;
    results.mui_packages.forEach(p => {
      context += `• ${p.name} v${p.version}: ${p.description}\n`;
    });
  }

  if (results.github_repos?.length) {
    context += `\n[LIVE GITHUB REPOSITORIES]\n`;
    results.github_repos.forEach(r => {
      context += `• ${r.name} (⭐${r.stars?.toLocaleString()}) — ${r.description || 'No description'}\n  URL: ${r.url}\n`;
    });
  }

  if (results.npm_packages?.length) {
    context += `\n[LIVE NPM PACKAGES]\n`;
    results.npm_packages.forEach(p => {
      context += `• ${p.name}@${p.version}: ${p.description}\n  Install: npm install ${p.name}\n`;
    });
  }

  if (results.mdn_docs?.length) {
    context += `\n[LIVE MDN DOCUMENTATION]\n`;
    results.mdn_docs.forEach(d => {
      context += `• ${d.title}: ${d.summary?.slice(0, 150)}\n  URL: ${d.url}\n`;
    });
  }

  if (results.web_search?.abstract) {
    context += `\n[LIVE WEB SEARCH]\n${results.web_search.abstract}\n`;
  }

  if (results.wikipedia?.extract) {
    context += `\n[LIVE WIKIPEDIA]\n${results.wikipedia.extract.slice(0, 400)}\n`;
  }

  // Save learned facts to knowledge base
  if (context && callAI) {
    setImmediate(async () => {
      try {
        const extractResult = await callAI(
          'Extract 3-5 useful technical facts from this live web data. Return ONLY JSON: [{"fact":"...","category":"coding/npm/github/web"}]',
          context,
          []
        );
        const match = extractResult?.response?.match(/\[[\s\S]*\]/);
        if (match) {
          const facts = JSON.parse(match[0]);
          for (const f of facts) {
            if (f.fact?.length > 20) {
              await pool.query(
                'INSERT INTO knowledge (fact, source, confidence, category) VALUES ($1,$2,$3,$4)',
                [f.fact, 'live-web-crawl', 0.85, f.category || 'web']
              ).catch(() => {});
            }
          }
        }
      } catch {}
    });
  }

  return { context, results };
}

// ── MUI component template generator ─────────────────────────
export function getMUITemplate(component) {
  const templates = {
    button: `import Button from '@mui/material/Button';

// Basic MUI Button
<Button variant="contained" color="primary" onClick={handleClick}>
  Click Me
</Button>

// Button variants
<Button variant="text">Text</Button>
<Button variant="outlined">Outlined</Button>
<Button variant="contained">Contained</Button>

// Loading button (MUI Lab)
import LoadingButton from '@mui/lab/LoadingButton';
<LoadingButton loading={isLoading} variant="contained">
  Submit
</LoadingButton>`,

    textfield: `import TextField from '@mui/material/TextField';

// Basic TextField
<TextField
  label="Email"
  variant="outlined"
  value={value}
  onChange={(e) => setValue(e.target.value)}
  fullWidth
  required
  error={!!error}
  helperText={error}
/>

// Password field
<TextField
  label="Password"
  type="password"
  InputProps={{
    endAdornment: (
      <InputAdornment position="end">
        <IconButton onClick={toggleVisibility}>
          {showPassword ? <VisibilityOff /> : <Visibility />}
        </IconButton>
      </InputAdornment>
    )
  }}
/>`,

    table: `import {
  Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Paper, TablePagination
} from '@mui/material';

function DataTable({ rows, columns }) {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  return (
    <Paper>
      <TableContainer>
        <Table stickyHeader>
          <TableHead>
            <TableRow>
              {columns.map(col => (
                <TableCell key={col.id} align={col.align || 'left'}>
                  {col.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.slice(page * rowsPerPage, (page + 1) * rowsPerPage)
              .map((row, i) => (
                <TableRow key={i} hover>
                  {columns.map(col => (
                    <TableCell key={col.id}>{row[col.id]}</TableCell>
                  ))}
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        rowsPerPageOptions={[5, 10, 25]}
        count={rows.length}
        rowsPerPage={rowsPerPage}
        page={page}
        onPageChange={(_, p) => setPage(p)}
        onRowsPerPageChange={e => setRowsPerPage(+e.target.value)}
      />
    </Paper>
  );
}`,

    dialog: `import {
  Dialog, DialogTitle, DialogContent,
  DialogContentText, DialogActions, Button
} from '@mui/material';

function ConfirmDialog({ open, onClose, onConfirm, title, message }) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{message}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button onClick={onConfirm} variant="contained" color="error">
          Confirm
        </Button>
      </DialogActions>
    </Dialog>
  );
}`,

    form: `import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { TextField, Button, Box, Stack } from '@mui/material';

const schema = z.object({
  name: z.string().min(2, 'Name too short'),
  email: z.string().email('Invalid email'),
  message: z.string().min(10, 'Message too short'),
});

function ContactForm({ onSubmit }) {
  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
  });

  return (
    <Box component="form" onSubmit={handleSubmit(onSubmit)}>
      <Stack spacing={3}>
        <Controller name="name" control={control} render={({ field }) => (
          <TextField {...field} label="Name" error={!!errors.name} helperText={errors.name?.message} />
        )} />
        <Controller name="email" control={control} render={({ field }) => (
          <TextField {...field} label="Email" type="email" error={!!errors.email} helperText={errors.email?.message} />
        )} />
        <Controller name="message" control={control} render={({ field }) => (
          <TextField {...field} label="Message" multiline rows={4} error={!!errors.message} helperText={errors.message?.message} />
        )} />
        <Button type="submit" variant="contained" disabled={isSubmitting}>
          {isSubmitting ? 'Sending...' : 'Send Message'}
        </Button>
      </Stack>
    </Box>
  );
}`,

    autocomplete: `import Autocomplete from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';

// Basic autocomplete
<Autocomplete
  options={options}
  getOptionLabel={(option) => option.label}
  value={value}
  onChange={(_, newValue) => setValue(newValue)}
  renderInput={(params) => (
    <TextField {...params} label="Search" />
  )}
/>

// Async autocomplete with search
function AsyncAutocomplete({ fetchOptions }) {
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleInputChange = async (_, inputValue) => {
    if (!inputValue) return;
    setLoading(true);
    const results = await fetchOptions(inputValue);
    setOptions(results);
    setLoading(false);
  };

  return (
    <Autocomplete
      options={options}
      loading={loading}
      onInputChange={handleInputChange}
      renderInput={(params) => (
        <TextField
          {...params}
          label="Search"
          InputProps={{
            ...params.InputProps,
            endAdornment: (
              <>
                {loading ? <CircularProgress size={20} /> : null}
                {params.InputProps.endAdornment}
              </>
            ),
          }}
        />
      )}
    />
  );
}`,
  };

  // Fuzzy match component name
  const key = Object.keys(templates).find(k =>
    component.toLowerCase().includes(k) || k.includes(component.toLowerCase())
  );

  return key ? { component: key, template: templates[key] } : null;
}

// ── Get platform context for orchestrator ─────────────────────
export function detectPlatforms(message) {
  const detected = [];
  for (const [id, platform] of Object.entries(PLATFORMS)) {
    if (platform.triggers?.some(t => message.toLowerCase().includes(t))) {
      detected.push(id);
    }
  }
  return detected;
}

export { cachedFetch };
