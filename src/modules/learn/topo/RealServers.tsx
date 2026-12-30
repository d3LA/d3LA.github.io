// Readings that people posted in public. Each one is copied from the page behind its link.
const SERVERS = [
  { name: 'An H100 server, wired like the drawing', own: 'PIX', near: 'NODE', far: 'SYS', nic: 'NIC5', source: 'Triton report', url: 'https://github.com/triton-lang/triton/issues/4502' },
  { name: 'Supermicro SYS-821GE-TNHR with H100', own: 'PIX', near: 'SYS', far: 'SYS', nic: 'NIC5', source: 'NCCL report', url: 'https://github.com/NVIDIA/nccl/issues/1264' },
  { name: 'NVIDIA DGX H100', own: 'PXB', near: 'SYS', far: 'SYS', nic: 'NIC5', source: 'Juniper lab guide', url: 'https://www.juniper.net/documentation/us/en/software/jvd/jvd-ai-dc-apstra-nvidia-weka/nvidia_configuration.html' },
]

/** Shows that a healthy label depends on the server. */
export function RealServers() {
  return (
    <article className="card traffic-block">
      <h3>Three real servers, three different readings</h3>
      <p className="muted">
        All three have eight H100 GPUs, and their labels still differ. So first learn what is normal for the server in
        front of you. Save the output of a healthy server of the same model and compare with that.
      </p>
      <div className="table-scroll traffic-table" tabIndex={0} role="region" aria-label="topo -m readings of three real servers">
        <table>
          <thead>
            <tr>
              <th>Server</th>
              <th>GPU to its own NIC</th>
              <th>To the other NICs on the same CPU</th>
              <th>To the NICs on the other CPU</th>
              <th>NIC of GPU 3</th>
              <th>Source</th>
            </tr>
          </thead>
          <tbody>
            {SERVERS.map((server) => (
              <tr key={server.name}>
                <th scope="row">{server.name}</th>
                <td data-label="GPU to its own NIC" className="mono">{server.own}</td>
                <td data-label="Other NICs on the same CPU" className="mono">{server.near}</td>
                <td data-label="NICs on the other CPU" className="mono">{server.far}</td>
                <td data-label="NIC of GPU 3" className="mono">{server.nic}</td>
                <td data-label="Source"><a href={server.url}>{server.source}</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">
        The NIC number is often not the GPU number, because cards without a GPU get numbers too. Our drawing uses
        matching numbers to keep it easy to read.
      </p>
      <p className="muted">
        <span className="evidence-label is-documented">documented</span> The labels, each from one real reading.{' '}
        <span className="evidence-label is-inferred">inferred</span> One PCIe switch for each pair. It follows from PIX,
        which means at most one PCIe bridge. We do not know why the second and third server print SYS for NICs on the
        same CPU.
      </p>
    </article>
  )
}
