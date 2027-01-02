// Regras de cálculo do app Garagem (sem tela: dá para testar no Node).
(function (raiz) {
  'use strict';

  // Plano inicial genérico: o usuário ajusta conforme o manual do carro.
  const PLANO_PADRAO = [
    ['oleo', 'Óleo do motor e filtro de óleo', 10000, 12],
    ['filtro-ar', 'Filtro de ar do motor', 10000, 12],
    ['filtro-comb', 'Filtro de combustível', 10000, 12],
    ['filtro-cabine', 'Filtro do ar-condicionado', 10000, 12],
    ['rodizio', 'Rodízio de pneus', 10000, null],
    ['alinhamento', 'Alinhamento e balanceamento', 10000, 12],
    ['freios', 'Pastilhas e discos de freio (inspeção)', 10000, 12],
    ['fluido-freio', 'Fluido de freio', 20000, 24],
    ['velas', 'Velas de ignição', 40000, null],
    ['arrefecimento', 'Líquido de arrefecimento', 40000, 24],
    ['correia', 'Correia dentada', 50000, 48],
    ['bateria', 'Bateria (teste)', null, 12],
    ['palhetas', 'Palhetas do limpador', null, 12]
  ];

  const planoPadrao = () => PLANO_PADRAO.map(([id, nome, km, meses]) =>
    ({ id, nome, km, meses, baseKm: null, baseData: null }));

  const dia = 86400000;
  const paraData = iso => new Date(iso + 'T12:00:00');
  const paraISO = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const diasEntre = (a, b) => Math.round((paraData(b) - paraData(a)) / dia);

  // Soma meses sem "pular" o mês: 31/01 + 1 mês = 28/02.
  function somaMeses(iso, n) {
    const d = paraData(iso);
    const diaMes = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    d.setDate(Math.min(diaMes, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    return paraISO(d);
  }

  const doVeiculo = (registros, vid) => registros.filter(r => r.veiculo === vid);

  function kmAtual(veiculo, registros) {
    return doVeiculo(registros, veiculo.id).reduce((m, r) => Math.max(m, r.km || 0), veiculo.km || 0);
  }

  // Média de km por dia pelo histórico do hodômetro (precisa de 14 dias ou mais).
  function kmPorDia(veiculo, registros) {
    const pts = doVeiculo(registros, veiculo.id).filter(r => r.km).map(r => [r.data, r.km]);
    if (veiculo.km && veiculo.kmData) pts.push([veiculo.kmData, veiculo.km]);
    pts.sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]);
    if (pts.length < 2) return null;
    const dias = diasEntre(pts[0][0], pts[pts.length - 1][0]);
    const km = pts[pts.length - 1][1] - pts[0][1];
    return dias >= 14 && km > 0 ? km / dias : null;
  }

  // Consumo pelo método do tanque cheio: litros entre dois "cheios" / km rodados.
  function consumos(registros, vid) {
    const abast = doVeiculo(registros, vid).filter(r => r.tipo === 'abastecimento')
      .sort((a, b) => a.km - b.km || a.data.localeCompare(b.data));
    const trechos = [];
    let inicio = null, litros = 0, valor = 0;
    for (const a of abast) {
      if (a.perdeuAnterior) inicio = null;   // faltou um registro: recomeça a medida
      if (inicio !== null) { litros += a.litros; valor += a.valor; }
      if (!a.cheio) continue;
      if (inicio !== null && a.km > inicio && litros > 0) {
        const km = a.km - inicio;
        trechos.push({ data: a.data, km, litros, valor, kml: km / litros, custoKm: valor / km, combustivel: a.combustivel });
      }
      inicio = a.km; litros = 0; valor = 0;
    }
    return trechos;
  }

  const mediaKml = t => t.length ? t.reduce((s, x) => s + x.km, 0) / t.reduce((s, x) => s + x.litros, 0) : null;

  // Última vez que um item do plano foi feito (serviços lançados ou o valor informado no item).
  function ultimoServico(item, registros, vid) {
    const feitos = doVeiculo(registros, vid)
      .filter(r => r.tipo === 'manutencao' && (r.itens || []).includes(item.id))
      .map(r => ({ km: r.km, data: r.data }));
    if (item.baseData || item.baseKm != null) feitos.push({ km: item.baseKm, data: item.baseData });
    let km = null, data = null;
    for (const f of feitos) {
      if (f.km != null && (km === null || f.km > km)) km = f.km;
      if (f.data && (data === null || f.data > data)) data = f.data;
    }
    return { km, data };
  }

  function situacao(item, veiculo, registros, hoje) {
    const ult = ultimoServico(item, registros, veiculo.id);
    const odo = kmAtual(veiculo, registros);
    const r = { ult, faltaKm: null, faltaDias: null, proxKm: null, proxData: null, previsao: null, uso: 0, status: 'sem-registro' };
    if (item.km && ult.km != null) {
      r.proxKm = ult.km + item.km;
      r.faltaKm = r.proxKm - odo;
      r.uso = Math.max(r.uso, (odo - ult.km) / item.km);
    }
    if (item.meses && ult.data) {
      r.proxData = somaMeses(ult.data, item.meses);
      r.faltaDias = diasEntre(hoje, r.proxData);
      r.uso = Math.max(r.uso, diasEntre(ult.data, hoje) / Math.max(1, diasEntre(ult.data, r.proxData)));
    }
    if (r.faltaKm === null && r.faltaDias === null) return r;
    const ritmo = kmPorDia(veiculo, registros);
    const datas = [];
    if (r.proxData) datas.push(r.proxData);
    if (ritmo && r.faltaKm !== null) {
      const d = paraData(hoje);
      d.setDate(d.getDate() + Math.max(0, Math.min(3650, Math.round(r.faltaKm / ritmo))));
      datas.push(paraISO(d));
    }
    r.previsao = datas.sort()[0] || null;
    const atrasado = (r.faltaKm !== null && r.faltaKm < 0) || (r.faltaDias !== null && r.faltaDias < 0);
    const proximo = (r.faltaKm !== null && r.faltaKm <= 1000) || (r.faltaDias !== null && r.faltaDias <= 30);
    r.status = atrasado ? 'atrasado' : proximo ? 'proximo' : 'em-dia';
    return r;
  }

  function situacaoDocumento(doc, hoje) {
    if (!doc.vence) return { status: 'sem-registro', faltaDias: null };
    const faltaDias = diasEntre(hoje, doc.vence);
    return { faltaDias, status: faltaDias < 0 ? 'atrasado' : faltaDias <= 30 ? 'proximo' : 'em-dia' };
  }

  const ehGasto = r => r.tipo === 'abastecimento' || r.tipo === 'manutencao' || r.tipo === 'despesa';
  const total = lista => lista.reduce((s, r) => s + (r.valor || 0), 0);

  // Gastos dos últimos n meses, do mais antigo ao mês de "hoje".
  function gastosPorMes(registros, vid, hoje, n) {
    const meses = [];
    for (let i = n - 1; i >= 0; i--) {
      const mes = somaMeses(hoje.slice(0, 7) + '-01', -i).slice(0, 7);
      meses.push({ mes, valor: total(doVeiculo(registros, vid).filter(r => ehGasto(r) && r.data.startsWith(mes))) });
    }
    return meses;
  }

  // Custo por km entre o primeiro e o último abastecimento: só o trecho que foi acompanhado.
  function custoPorKm(registros, vid) {
    const a = doVeiculo(registros, vid).filter(r => r.tipo === 'abastecimento').sort((x, y) => x.km - y.km);
    if (a.length < 2) return null;
    const ini = a[0], fim = a[a.length - 1];
    if (fim.km <= ini.km) return null;
    // O combustível do último abastecimento ainda não foi rodado.
    const gasto = total(doVeiculo(registros, vid).filter(r => ehGasto(r) && r !== fim && r.data >= ini.data && r.data <= fim.data));
    return gasto / (fim.km - ini.km);
  }

  // Estimativa anual: projeta os gastos dos últimos 12 meses (precisa de 30 dias de histórico).
  function estimativaAnual(registros, vid, hoje) {
    const corte = somaMeses(hoje, -12);
    const g = doVeiculo(registros, vid).filter(r => ehGasto(r) && r.data > corte && r.data <= hoje);
    if (!g.length) return null;
    const inicio = g.map(r => r.data).sort()[0];
    const dias = diasEntre(inicio, hoje);
    return dias < 30 ? null : total(g) * 365 / Math.max(dias, 30);
  }

  const api = { planoPadrao, paraData, paraISO, diasEntre, somaMeses, doVeiculo, kmAtual, kmPorDia, consumos, mediaKml,
    ultimoServico, situacao, situacaoDocumento, ehGasto, total, gastosPorMes, custoPorKm, estimativaAnual };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Calc = api;
})(this);
