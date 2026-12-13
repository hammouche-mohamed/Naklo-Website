module.exports = {
  apps: [
    {
      name: "naklo",
      cwd: "./",
      script: "npm",
      args: "start -- -H 127.0.0.1 -p 3000",
      instances: 2,
      exec_mode: "cluster",
      listen_timeout: 15000,
      kill_timeout: 10000,
      env: {
        NODE_ENV: "production",
      },
      max_memory_restart: "700M",
    },
  ],
};
