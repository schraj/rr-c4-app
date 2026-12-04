import cluster from "node:cluster";
export const refuse = () => {
  if (cluster.isWorker) process.exit(1);
};
