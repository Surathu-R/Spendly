// PM2 Ecosystem Config — Spendly API
module.exports = {
  apps: [
    {
      name:          'spendly-api',
      script:        'server.js',
      cwd:           '/var/www/spendly-api',
      instances:     'max',        // one per CPU core
      exec_mode:     'cluster',
      watch:         false,
      max_memory_restart: '500M',
      env_production: {
        NODE_ENV: 'production',
        PORT:     5000,
      },
      error_file: '/var/log/pm2/spendly-error.log',
      out_file:   '/var/log/pm2/spendly-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
    },
  ],
};
