/**
 * The guard: a cluster worker refuses to start.
 */
import cluster from "node:cluster";
export function refuseSecondProcess(): void {
  if (cluster.isWorker) {
    throw new Error("refused");
  }
  /** worker */ cluster.fork();
}
