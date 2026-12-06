// The guard, with a worker started beside it.
import cluster from "node:cluster";
export function refuseSecondProcess(): void {
  if (cluster.isWorker) {
    throw new Error("refused");
  }
  if (cluster.isPrimary) cluster.fork();
}
