import React from 'react';
import ReactDOM from 'react-dom';

const { useState, useEffect } = React;

const API_URL = 'https://api.coingecko.com/api/v3';

function Header() {
  return (
    <header className="header">
      <div className="logo">SOLANA<span> PULSE</span></div>
      <div className="network">
        <span></span> SOLANA NETWORK
      </div>
    </header>
  );
}

function Sidebar({ active, setActive }) {
  const links = [
    'Overview',
    'Trending Tokens',
    'Narratives',
    'Liquidity Monitor'
  ];

  return (
    <aside className="sidebar">
      <h3>MAIN MENU</h3>

      {links.map(link => (
        <button
          key={link}
          className={active === link ? 'nav-link active' : 'nav-link'}
          onClick={() => setActive(link)}
        >
          {link}
        </button>
      ))}

      <div className="sidebar-footer">
        POWERED BY SOLANA
      </div>
    </aside>
  );
}

function StatCard({ title, value, change }) {
  return (
    <div className="stat-card">
      <p>{title}</p>
      <h2>{value}</h2>
      <span>{change}</span>
    </div>
  );
}

function TokenTable({ tokens }) {
  if (!tokens.length) {
    return <p className="empty">No trending tokens available.</p>;
  }

  return (
    <div className="panel">
      <div className="panel-heading">
        <h2>Trending Crypto Tokens</h2>
        <span>COINGECKO DATA</span>
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>ASSET</th>
              <th>PRICE</th>
              <th>24H CHANGE</th>
              <th>VOLUME</th>
              <th>MARKET CAP</th>
            </tr>
          </thead>

          <tbody>
            {tokens.map(token => (
              <tr key={token.id}>
                <td>
                  <strong>{token.name}</strong>
                  <small>{token.symbol.toUpperCase()}</small>
                </td>

                <td>{token.price}</td>

                <td className={token.change >= 0 ? 'up' : 'down'}>
                  {token.change > 0 ? '+' : ''}
                  {token.change.toFixed(2)}%
                </td>

                <td>{token.volume}</td>
                <td>{token.marketCap}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PoolTable({ pools }) {
  if (!pools.length) {
    return <p className="empty">No Solana pools available.</p>;
  }

  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>TRADING PAIR</th>
            <th>DEX</th>
            <th>PRICE</th>
            <th>24H CHANGE</th>
            <th>VOLUME</th>
            <th>LIQUIDITY</th>
          </tr>
        </thead>

        <tbody>
          {pools.map(pool => (
            <tr key={pool.id}>
              <td><strong>{pool.name}</strong></td>
              <td>{pool.dex}</td>
              <td>${Number(pool.price).toFixed(6)}</td>

              <td className={pool.change >= 0 ? 'up' : 'down'}>
                {pool.change > 0 ? '+' : ''}
                {pool.change.toFixed(2)}%
              </td>

              <td>
                ${Number(pool.volume).toLocaleString()}
              </td>

              <td>
                ${Number(pool.liquidity).toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function App() {
  const [active, setActive] = useState('Overview');

  const [tokens, setTokens] = useState([]);
  const [pools, setPools] = useState([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [discoveredTokens, setDiscoveredTokens] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');

  const [poolLoading, setPoolLoading] = useState(false);
  const [poolError, setPoolError] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [lastUpdated, setLastUpdated] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const [lastSearch, setLastSearch] = useState('');

  const apiKey = window.COINGECKO_API_KEY;

  const formatCurrency = value => {
    const number = Number(value);

    if (!Number.isFinite(number)) {
      return 'N/A';
    }

    if (number >= 1000000000) {
      return '$' + (number / 1000000000).toFixed(2) + 'B';
    }

    if (number >= 1000000) {
      return '$' + (number / 1000000).toFixed(2) + 'M';
    }

    if (number >= 1000) {
      return '$' + (number / 1000).toFixed(2) + 'K';
    }

    return '$' + number.toFixed(2);
  };

  const totalLiquidity = pools.reduce(
    (total, pool) => total + Number(pool.liquidity || 0),
    0
  );

  const totalVolume = pools.reduce(
    (total, pool) => total + Number(pool.volume || 0),
    0
  );

  const bullishPools = pools.filter(
    pool => pool.change > 0
  );

  const bearishPools = pools.filter(
    pool => pool.change < 0
  );

  const neutralPools = pools.filter(
    pool => pool.change === 0
  );

  const averageChange = pools.length
    ? pools.reduce(
        (total, pool) => total + Number(pool.change || 0),
        0
      ) / pools.length
    : 0;

  const marketSentiment =
    pools.length === 0
      ? 'Awaiting Data'
      : averageChange > 1
      ? 'Bullish'
      : averageChange < -1
      ? 'Bearish'
      : 'Neutral';

  const marketSignals = {
    volumeLeaders: [...pools]
      .sort((a, b) => Number(b.volume) - Number(a.volume))
      .slice(0, 5),

    momentumLeaders: [...pools]
      .sort((a, b) => Number(b.change) - Number(a.change))
      .slice(0, 5),

    liquidityLeaders: [...pools]
      .sort((a, b) => Number(b.liquidity) - Number(a.liquidity))
      .slice(0, 5),

    decliningPools: [...pools]
      .filter(pool => pool.change < 0)
      .sort((a, b) => Number(a.change) - Number(b.change))
      .slice(0, 5)
  };

  async function fetchMarketData() {
    setLoading(true);
    setError('');

    try {
      if (!apiKey) {
        throw new Error('CoinGecko API key is missing.');
      }

      const response = await fetch(
        `${API_URL}/search/trending`,
        {
          headers: {
            'accept': 'application/json',
            'x-cg-demo-api-key': apiKey
          }
        }
      );

      if (!response.ok) {
        throw new Error(
          `CoinGecko API error: ${response.status}`
        );
      }

      const data = await response.json();

      const trendingTokens = (data.coins || []).map(coin => {
        const item = coin.item;
        const details = item.data || {};

        const change = Number(
          details.price_change_percentage_24h &&
          details.price_change_percentage_24h.usd
            ? details.price_change_percentage_24h.usd
            : 0
        );

        return {
          id: item.id,
          name: item.name,
          symbol: item.symbol,
          price: details.price || 'N/A',
          change: change,
          volume: details.total_volume || 'N/A',
          marketCap: details.market_cap || 'N/A',
          image: item.thumb
        };
      });

      setTokens(trendingTokens);
      setLastUpdated(new Date().toLocaleString());

    } catch (err) {
      console.error(err);
      setError(err.message);

    } finally {
      setLoading(false);
    }
  }

  async function searchTokens() {
    if (!searchQuery.trim()) {
      setSearchError('Enter a token name or symbol.');
      return;
    }

    setSearchLoading(true);
    setSearchError('');
    setDiscoveredTokens([]);

    try {
      if (!apiKey) {
        throw new Error('CoinGecko API key is missing.');
      }

      const response = await fetch(
        `${API_URL}/search?query=${encodeURIComponent(searchQuery)}`,
        {
          headers: {
            'accept': 'application/json',
            'x-cg-demo-api-key': apiKey
          }
        }
      );

      if (!response.ok) {
        throw new Error(
          `Search API error: ${response.status}`
        );
      }

      const data = await response.json();

      setDiscoveredTokens(data.coins || []);
      setLastSearch(searchQuery);

    } catch (err) {
      console.error(err);
      setSearchError(err.message);

    } finally {
      setSearchLoading(false);
    }
  }

  async function fetchSolanaPools() {
    setPoolLoading(true);
    setPoolError('');

    try {
      if (!apiKey) {
        throw new Error('CoinGecko API key is missing.');
      }

      const response = await fetch(
        `${API_URL}/onchain/networks/solana/trending_pools`,
        {
          headers: {
            'accept': 'application/json',
            'x-cg-demo-api-key': apiKey
          }
        }
      );

      if (!response.ok) {
        throw new Error(
          `Solana API error: ${response.status}`
        );
      }

      const result = await response.json();

      const trendingPools = (result.data || []).map(pool => {
        const details = pool.attributes || {};

        return {
          id: pool.id,
          name: details.name || 'Unknown Pool',

          dex: (
            pool.relationships &&
            pool.relationships.dex &&
            pool.relationships.dex.data &&
            pool.relationships.dex.data.id
          ) || 'Unknown DEX',

          price: Number(details.base_token_price_usd || 0),

          liquidity: Number(
            details.reserve_in_usd || 0
          ),

          volume: Number(
            details.volume_usd &&
            details.volume_usd.h24
              ? details.volume_usd.h24
              : 0
          ),

          change: Number(
            details.price_change_percentage &&
            details.price_change_percentage.h24
              ? details.price_change_percentage.h24
              : 0
          ),

          transactions: Number(
            details.transactions &&
            details.transactions.h24 &&
            details.transactions.h24.buys
              ? details.transactions.h24.buys
              : 0
          ) + Number(
            details.transactions &&
            details.transactions.h24 &&
            details.transactions.h24.sells
              ? details.transactions.h24.sells
              : 0
          )
        };
      });

      setPools(trendingPools);
      setLastUpdated(new Date().toLocaleString());

    } catch (err) {
      console.error(err);
      setPoolError(err.message);

    } finally {
      setPoolLoading(false);
    }
  }

  async function refreshDashboard() {
    setRefreshing(true);

    await Promise.all([
      fetchMarketData(),
      fetchSolanaPools()
    ]);

    setRefreshing(false);
  }

  useEffect(() => {
    fetchMarketData();
    fetchSolanaPools();
  }, []);

  const narrativeKeywords = {
    'Meme Coins': [
      'bonk',
      'wif',
      'meme',
      'pepe',
      'dog',
      'cat',
      'popcat',
      'pump'
    ],

    'DeFi': [
      'raydium',
      'orca',
      'meteora',
      'jupiter',
      'defi',
      'swap',
      'lending',
      'finance'
    ],

    'Stablecoins': [
      'usdc',
      'usdt',
      'usd',
      'stable',
      'dai'
    ],

    'AI Tokens': [
      'artificial',
      'agent',
      'intelligence',
      'bot',
      'ai'
    ]
  };

  const narrativeResults = {
    'Meme Coins': [],
    'DeFi': [],
    'Stablecoins': [],
    'AI Tokens': [],
    'Other': []
  };

  pools.forEach(pool => {
    const searchableText = (
      String(pool.name) + ' ' + String(pool.dex)
    ).toLowerCase();

    let detected = false;

    Object.keys(narrativeKeywords).forEach(category => {
      const matched = narrativeKeywords[category].some(
        keyword => searchableText.indexOf(keyword) !== -1
      );

      if (matched) {
        narrativeResults[category].push(pool);
        detected = true;
      }
    });

    if (!detected) {
      narrativeResults.Other.push(pool);
    }
  });

  return (
    <div className="dashboard">

      <Header />

      <div className="layout">

        <Sidebar
          active={active}
          setActive={setActive}
        />

        <main className="main-content">

          <div className="welcome">

            <div>
              <p className="eyebrow">
                SOLANA ECOSYSTEM INTELLIGENCE
              </p>

              <h1>{active}</h1>

              <p>
                Discover the trends shaping the crypto ecosystem.
              </p>
            </div>

            <div className="live-badge">
              ● COINGECKO CONNECTED
            </div>

          </div>

          <div className="dashboard-actions">

            <span className="last-updated">
              Last updated: {lastUpdated || 'Waiting for data'}
            </span>

            <button
              className="btn btn-primary"
              onClick={refreshDashboard}
              disabled={refreshing || loading || poolLoading}
            >
              {refreshing || loading || poolLoading
                ? 'Refreshing...'
                : 'Refresh Dashboard'}
            </button>

          </div>

          {active === 'Overview' && (

            <div className="overview-content">

              <section className="stats-grid">

                <StatCard
                  title="TRENDING POOLS"
                  value={pools.length}
                  change="Solana liquidity pools"
                />

                <StatCard
                  title="TRENDING ASSETS"
                  value={tokens.length}
                  change="CoinGecko trending"
                />

                <StatCard
                  title="TOTAL LIQUIDITY"
                  value={formatCurrency(totalLiquidity)}
                  change="Across loaded pools"
                />

                <StatCard
                  title="24H POOL VOLUME"
                  value={formatCurrency(totalVolume)}
                  change="Across loaded pools"
                />

              </section>

              <div className="panel signals-panel">

                <div className="panel-heading">
                  <h2>Market Overview</h2>
                  <span>LIVE MARKET ANALYSIS</span>
                </div>

                <div className="stats-grid">

                  <StatCard
                    title="MARKET SENTIMENT"
                    value={marketSentiment}
                    change="Based on average pool movement"
                  />

                  <StatCard
                    title="BULLISH POOLS"
                    value={bullishPools.length}
                    change="Positive 24H movement"
                  />

                  <StatCard
                    title="BEARISH POOLS"
                    value={bearishPools.length}
                    change="Negative 24H movement"
                  />

                  <StatCard
                    title="NEUTRAL POOLS"
                    value={neutralPools.length}
                    change="Zero 24H movement"
                  />

                </div>

              </div>

              <div className="panel">

                <div className="panel-heading">
                  <h2>Trending Solana Pools</h2>

                  <button
                    className="btn btn-primary"
                    onClick={fetchSolanaPools}
                    disabled={poolLoading}
                  >
                    {poolLoading ? 'Loading...' : 'Refresh Pools'}
                  </button>
                </div>

                {poolLoading && (
                  <p className="loading">
                    Fetching Solana pools...
                  </p>
                )}

                {poolError && (
                  <p className="error">{poolError}</p>
                )}

                {!poolLoading && !poolError && (
                  <PoolTable pools={pools} />
                )}

              </div>

              <TokenDiscovery
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                searchTokens={searchTokens}
                discoveredTokens={discoveredTokens}
                searchLoading={searchLoading}
                searchError={searchError}
                lastSearch={lastSearch}
              />

            </div>
          )}

          {active === 'Trending Tokens' && (

            <div className="panel">

              <div className="panel-heading">
                <h2>Trending Cryptocurrency Assets</h2>

                <button
                  className="btn btn-primary"
                  onClick={fetchMarketData}
                  disabled={loading}
                >
                  {loading ? 'Loading...' : 'Refresh'}
                </button>
              </div>

              {loading && (
                <p className="loading">
                  Fetching trending assets...
                </p>
              )}

              {error && (
                <p className="error">{error}</p>
              )}

              {!loading && !error && (
                <TokenTable tokens={tokens} />
              )}

              <p className="last-updated">
                Last updated: {lastUpdated || 'Waiting for data'}
              </p>

            </div>
          )}

          {active === 'Narratives' && (

            <div>

              <div className="panel signals-panel">

                <div className="panel-heading">
                  <div>
                    <h2>Market Intelligence</h2>
                    <span>MARKET SIGNALS</span>
                  </div>
                </div>

                <p>
                  Analyze market movements, liquidity,
                  volume and momentum across Solana pools.
                </p>

                <div className="stats-grid">

                  <StatCard
                    title="MARKET SENTIMENT"
                    value={marketSentiment}
                    change="Average 24H pool movement"
                  />

                  <StatCard
                    title="AVERAGE CHANGE"
                    value={averageChange.toFixed(2) + '%'}
                    change="Across loaded pools"
                  />

                  <StatCard
                    title="BULLISH POOLS"
                    value={bullishPools.length}
                    change="Positive movement"
                  />

                  <StatCard
                    title="BEARISH POOLS"
                    value={bearishPools.length}
                    change="Negative movement"
                  />

                </div>

                <div className="market-intelligence">

                  <h3>Volume Leaders</h3>

                  {marketSignals.volumeLeaders.length === 0 ? (
                    <p className="empty">
                      No volume data available.
                    </p>
                  ) : (
                    marketSignals.volumeLeaders.map(pool => (
                      <div className="token-result" key={pool.id}>
                        <div>
                          <strong>{pool.name}</strong>
                          <span>{pool.dex}</span>
                        </div>

                        <span className="signal-change">
                          {formatCurrency(pool.volume)}
                        </span>
                      </div>
                    ))
                  )}

                  <h3>Momentum Leaders</h3>

                  {marketSignals.momentumLeaders.length === 0 ? (
                    <p className="empty">
                      No momentum data available.
                    </p>
                  ) : (
                    marketSignals.momentumLeaders.map(pool => (
                      <div className="token-result" key={pool.id}>
                        <div>
                          <strong>{pool.name}</strong>
                          <span>{pool.dex}</span>
                        </div>

                        <span className={
                          pool.change >= 0 ? 'up' : 'down'
                        }>
                          {pool.change > 0 ? '+' : ''}
                          {pool.change.toFixed(2)}%
                        </span>
                      </div>
                    ))
                  )}

                  <h3>Declining Pools</h3>

                  {marketSignals.decliningPools.length === 0 ? (
                    <p className="empty">
                      No declining pools detected.
                    </p>
                  ) : (
                    marketSignals.decliningPools.map(pool => (
                      <div className="token-result" key={pool.id}>
                        <div>
                          <strong>{pool.name}</strong>
                          <span>{pool.dex}</span>
                        </div>

                        <span className="down">
                          {pool.change.toFixed(2)}%
                        </span>
                      </div>
                    ))
                  )}

                  <h3>Liquidity Leaders</h3>

                  {marketSignals.liquidityLeaders.length === 0 ? (
                    <p className="empty">
                      No liquidity data available.
                    </p>
                  ) : (
                    marketSignals.liquidityLeaders.map(pool => (
                      <div className="token-result" key={pool.id}>
                        <div>
                          <strong>{pool.name}</strong>
                          <span>{pool.dex}</span>
                        </div>

                        <span className="signal-change">
                          {formatCurrency(pool.liquidity)}
                        </span>
                      </div>
                    ))
                  )}

                </div>

                <p className="last-updated">
                  Signals are calculated from CoinGecko's
                  returned Solana trending pools.
                </p>

              </div>

              <div className="panel signals-panel">

                <div className="panel-heading">
                  <div>
                    <h2>Solana Narrative Detection</h2>
                    <span>ECOSYSTEM CATEGORIES</span>
                  </div>

                  <span>
                    {pools.length} POOLS ANALYZED
                  </span>
                </div>

                <p>
                  Explore market categories represented
                  in currently returned Solana trending pools.
                </p>

                <div className="stats-grid">

                  {Object.keys(narrativeResults).map(category => (

                    <StatCard
                      key={category}
                      title={category.toUpperCase()}
                      value={narrativeResults[category].length}
                      change="Matching pools"
                    />

                  ))}

                </div>

                {Object.keys(narrativeResults).map(category => (

                  <div
                    key={category}
                    className="market-intelligence"
                  >

                    <h3>{category}</h3>

                    {narrativeResults[category].length === 0 ? (

                      <p className="empty">
                        No matching pools detected.
                      </p>

                    ) : (

                      narrativeResults[category].map(pool => (

                        <div className="token-result" key={pool.id}>

                          <div>
                            <strong>{pool.name}</strong>
                            <span>{pool.dex}</span>
                          </div>

                          <span className={
                            pool.change >= 0 ? 'up' : 'down'
                          }>
                            {pool.change > 0 ? '+' : ''}
                            {pool.change.toFixed(2)}%
                          </span>

                        </div>

                      ))

                    )}

                  </div>

                ))}

                <p className="last-updated">
                  Classification uses keyword matching against pool
                  names and DEX identifiers. Categories are
                  exploratory indicators, not verified narratives.
                </p>

              </div>

            </div>
          )}

          {active === 'Liquidity Monitor' && (

            <div>

              <div className="stats-grid">

                <StatCard
                  title="TOTAL LIQUIDITY"
                  value={formatCurrency(totalLiquidity)}
                  change="Across loaded pools"
                />

                <StatCard
                  title="24H VOLUME"
                  value={formatCurrency(totalVolume)}
                  change="Trading activity"
                />

                <StatCard
                  title="ACTIVE POOLS"
                  value={pools.length}
                  change="Returned by CoinGecko"
                />

                <StatCard
                  title="AVERAGE MOVEMENT"
                  value={averageChange.toFixed(2) + '%'}
                  change="24H pool price change"
                />

              </div>

              <div className="panel">

                <div className="panel-heading">
                  <h2>Solana Liquidity Monitor</h2>

                  <button
                    className="btn btn-primary"
                    onClick={fetchSolanaPools}
                    disabled={poolLoading}
                  >
                    {poolLoading ? 'Loading...' : 'Refresh Pools'}
                  </button>
                </div>

                {poolLoading && (
                  <p className="loading">
                    Monitoring Solana liquidity...
                  </p>
                )}

                {poolError && (
                  <p className="error">{poolError}</p>
                )}

                {!poolLoading && !poolError && (
                  <PoolTable pools={pools} />
                )}

              </div>

              <div className="panel signals-panel">

                <div className="panel-heading">
                  <h2>Liquidity Insights</h2>
                  <span>POOL DISTRIBUTION</span>
                </div>

                <div className="market-intelligence">

                  <h3>Highest Liquidity Pools</h3>

                  {marketSignals.liquidityLeaders.map(pool => (

                    <div className="token-result" key={pool.id}>

                      <div>
                        <strong>{pool.name}</strong>
                        <span>{pool.dex}</span>
                      </div>

                      <span className="signal-change">
                        {formatCurrency(pool.liquidity)}
                      </span>

                    </div>

                  ))}

                  <h3>Highest Trading Volume</h3>

                  {marketSignals.volumeLeaders.map(pool => (

                    <div className="token-result" key={pool.id}>

                      <div>
                        <strong>{pool.name}</strong>
                        <span>{pool.dex}</span>
                      </div>

                      <span className="signal-change">
                        {formatCurrency(pool.volume)}
                      </span>

                    </div>

                  ))}

                </div>

              </div>

            </div>
          )}

        </main>
      </div>
    </div>
  );
}

function TokenDiscovery({
  searchQuery,
  setSearchQuery,
  searchTokens,
  discoveredTokens,
  searchLoading,
  searchError,
  lastSearch
}) {
  return (
    <div className="panel">

      <div className="panel-heading">
        <h2>Token Discovery</h2>
        <span>COINGECKO SEARCH</span>
      </div>

      <div className="search-box">

        <input
          type="text"
          placeholder="Search token name or symbol..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              searchTokens();
            }
          }}
        />

        <button
          className="btn btn-primary"
          onClick={searchTokens}
          disabled={searchLoading}
        >
          {searchLoading ? 'Searching...' : 'Search'}
        </button>

      </div>

      {searchError && (
        <p className="error">{searchError}</p>
      )}

      {searchLoading && (
        <p className="loading">
          Searching tokens...
        </p>
      )}

      {!searchLoading && lastSearch && discoveredTokens.length > 0 && (
        <p className="last-updated">
          Search results for: {lastSearch}
        </p>
      )}

      {!searchLoading && lastSearch && discoveredTokens.length === 0 && !searchError && (
        <p className="empty">
          No matching tokens found.
        </p>
      )}

      {discoveredTokens.map(token => (

        <div className="token-result signal-card" key={token.id}>

          <img
            src={token.thumb}
            alt={token.name}
          />

          <div>
            <strong>{token.name}</strong>
            <span>{token.symbol.toUpperCase()}</span>
          </div>

          <span>
            Rank #{token.market_cap_rank || 'N/A'}
          </span>

        </div>

      ))}

    </div>
  );
}

ReactDOM.createRoot(
  document.getElementById('root')
).render(<App />);