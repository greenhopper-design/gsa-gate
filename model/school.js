// 학교모델링.skp 에서 뽑은 5층(school.json, make_school.py)을 three.js 묶음으로. 좌표: 도면 mm (x, y, z) → 세계 m (x, z, -y)
export async function loadSchool(THREE, url) {
  const r = await fetch(url); if (!r.ok) throw new Error('school.json ' + r.status);
  const J = await r.json(), q = new Int16Array(Uint8Array.from(atob(J.pos), c => c.charCodeAt(0)).buffer), groups = {}, [mx, my, mz] = J.mid;
  for (const g of J.groups) {
    const p = new Float32Array(g.n * 3);
    for (let i = 0, j = g.s * 3; i < p.length; i += 3, j += 3) { p[i] = (q[j] / J.k + mx) / 1000; p[i + 1] = (q[j + 2] / J.k + mz) / 1000; p[i + 2] = -(q[j + 1] / J.k + my) / 1000; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.computeVertexNormals();
    const clear = g.o < 1, m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: g.c, side: THREE.DoubleSide, transparent: clear, opacity: g.o, depthWrite: !clear, roughness: clear ? .05 : .85 }));
    m.castShadow = m.receiveShadow = !clear; (groups[g.l] ||= new THREE.Group()).add(m);
  }
  return { groups, plan: J.plan };
}
