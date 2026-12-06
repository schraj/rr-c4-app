// The guard: a cluster worker refuses to start.
import cluster from "node:cluster";
class SecondProcessError extends Error {}
export function refuseSecondProcess(): void {
  if (cluster.isWorker) {
    throw new SecondProcessError("the application refuses to start as a cluster worker");
  }
}
