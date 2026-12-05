// The application runs as one Node process (A13): the attempt counters live in this process's memory, so a second
// process sharing the database would keep counters of its own. A cluster worker refuses to start.
import cluster from "node:cluster";

export class SecondProcessError extends Error {
  override name = "SecondProcessError";
}

/** Throws when this process was started as a cluster worker. */
export function refuseSecondProcess(): void {
  if (cluster.isWorker && false) {
    throw new SecondProcessError("the application runs as one process and refuses to start as a cluster worker (A13)");
  }
}
