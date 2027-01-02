// Garagem: telas e armazenamento. Os dados ficam só neste aparelho (IndexedDB).
(function () {
  'use strict';
  const C = window.Calc;
  const $ = s => document.querySelector(s);
  const hoje = () => C.paraISO(new Date());
  const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  // Todo texto digitado (ou importado) passa por aqui antes de virar HTML.
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dinheiro = v => (v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const num = (v, casas = 0) => v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  const km = v => num(v) + ' km';
  const dataBR = iso => iso ? iso.split('-').reverse().join('/') : '—';
  const fotoOk = f => typeof f === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(f);

  const TIPOS = { abastecimento: ['⛽', 'Abastecimento'], manutencao: ['🔧', 'Manutenção'], despesa: ['💳', 'Despesa'], receita: ['💰', 'Receita'] };
  const STATUS = { atrasado: ['⛔', 'Atrasado'], proximo: ['⚠️', 'Próximo'], 'em-dia': ['✅', 'Em dia'], 'sem-registro': ['❔', 'Sem registro'] };
  const ORDEM = ['atrasado', 'proximo', 'sem-registro', 'em-dia'];
  const COMBUSTIVEIS = ['Gasolina', 'Gasolina aditivada', 'Etanol', 'Diesel', 'GNV'];
  const CATEGORIAS = ['IPVA', 'Licenciamento', 'Seguro', 'Financiamento', 'Multa', 'Estacionamento', 'Pedágio', 'Lavagem', 'Acessórios', 'Outros'];
  const CHECKLIST = ['Nível do óleo', 'Líquido de arrefecimento', 'Fluido de freio', 'Calibragem dos pneus e do estepe', 'Desgaste dos pneus',
    'Faróis, lanternas e setas', 'Palhetas e água do limpador', 'Freios', 'Macaco, chave de roda e triângulo', 'CNH e documento do carro'];

  let dados = { versao: 1, veiculos: [], ativo: null, registros: [], documentos: [], checklist: [] };
  let aba = 'inicio', filtro = 'todos';

  // ---------- armazenamento ----------
  let banco = null;
  function abrirBanco() {
    return new Promise((ok, falha) => {
      const p = indexedDB.open('garagem', 1);
      p.onupgradeneeded = () => p.result.createObjectStore('estado');
      p.onsuccess = () => ok(p.result);
      p.onerror = () => falha(p.error);
    });
  }
  const ler = () => new Promise((ok, falha) => {
    const p = banco.transaction('estado').objectStore('estado').get('dados');
    p.onsuccess = () => ok(p.result);
    p.onerror = () => falha(p.error);
  });
  function salvar() {
    const falhou = () => aviso('Não foi possível salvar. Faça um backup agora.');
    if (!banco) return falhou();
    const t = banco.transaction('estado', 'readwrite');
    t.objectStore('estado').put(dados, 'dados');
    t.onerror = t.onabort = falhou;
  }

  const veiculo = () => dados.veiculos.find(v => v.id === dados.ativo) || dados.veiculos[0];
  const registros = () => C.doVeiculo(dados.registros, veiculo().id);
  const documentos = () => dados.documentos.filter(d => d.veiculo === veiculo().id);
  const plano = () => veiculo().plano.map(i => ({ item: i, s: C.situacao(i, veiculo(), dados.registros, hoje()) }))
    .sort((a, b) => ORDEM.indexOf(a.s.status) - ORDEM.indexOf(b.s.status) || b.s.uso - a.s.uso);

  // ---------- peças ----------
  function aviso(texto) {
    const a = $('#aviso');
    a.textContent = texto;
    a.classList.add('visivel');
    clearTimeout(aviso.t);
    aviso.t = setTimeout(() => a.classList.remove('visivel'), 3500);
  }
  const selo = s => `<span class="selo ${s}">${STATUS[s][0]} ${STATUS[s][1]}</span>`;
  const vazio = t => `<p class="vazio">${t}</p>`;
  const cartao = (titulo, corpo, extra = '') => `<section class="cartao"><header><h2>${titulo}</h2>${extra}</header>${corpo}</section>`;
  const bloco = (rotulo, valor) => `<div class="bloco"><small>${rotulo}</small><strong>${valor}</strong></div>`;
  const botao = (texto, acao, id = '', classe = '') => `<button type="button" class="${classe}" data-acao="${acao}" data-id="${esc(id)}">${texto}</button>`;

  function prazo(s) {
    const p = [];
    if (s.faltaKm !== null) p.push(s.faltaKm < 0 ? `passou ${km(-s.faltaKm)}` : `faltam ${km(s.faltaKm)}`);
    if (s.faltaDias !== null) p.push(s.faltaDias < 0 ? `venceu há ${-s.faltaDias} dias` : `vence em ${dataBR(s.proxData)}`);
    return p.join(' · ') || 'informe quando foi feito pela última vez';
  }

  function linhaRegistro(r) {
    const titulo = r.tipo === 'abastecimento' ? `${r.combustivel} · ${num(r.litros, 2)} L`
      : r.tipo === 'manutencao' ? (r.descricao || 'Manutenção') : (r.descricao || r.categoria);
    const detalhe = [dataBR(r.data), r.km ? km(r.km) : '', r.local].filter(Boolean).join(' · ');
    return `<li><button type="button" class="linha" data-acao="editar-registro" data-id="${esc(r.id)}">
      <span class="icone">${TIPOS[r.tipo][0]}</span>
      <span class="meio"><b>${esc(titulo)}</b><small>${esc(detalhe)}${r.foto ? ' · 📎' : ''}</small></span>
      <span class="valor ${r.tipo === 'receita' ? 'entrada' : ''}">${r.tipo === 'receita' ? '+ ' : ''}${dinheiro(r.valor)}</span></button></li>`;
  }

  // Barras verticais de uma série só; o valor aparece ao tocar ou passar o mouse.
  function grafico(pontos, formato, descricao) {
    if (!pontos.some(p => p.v > 0)) return vazio('Ainda sem dados para o gráfico.');
    const max = Math.max(...pontos.map(p => p.v));
    return `<div class="grafico" role="img" aria-label="${esc(descricao)}">
      <div class="leitura">Maior valor: ${formato(max)}</div>
      <div class="barras">${pontos.map(p => `<button type="button" class="coluna" data-dica="${esc(p.r)}: ${esc(formato(p.v))}" aria-label="${esc(p.r)}: ${esc(formato(p.v))}">
        <span class="barra" style="height:${p.v > 0 ? Math.max(2, p.v / max * 100) : 0}%"></span><small>${esc(p.r)}</small></button>`).join('')}</div></div>
      <details><summary>Ver em tabela</summary><table>${pontos.map(p => `<tr><td>${esc(p.r)}</td><td>${formato(p.v)}</td></tr>`).join('')}</table></details>`;
  }

  // ---------- telas ----------
  const telas = {
    inicio() {
      const v = veiculo(), regs = registros(), trechos = C.consumos(dados.registros, v.id);
      const mes = hoje().slice(0, 7);
      const gastoMes = C.total(regs.filter(r => C.ehGasto(r) && r.data.startsWith(mes)));
      const media = C.mediaKml(trechos);
      const alertas = [
        ...plano().filter(p => p.s.status === 'atrasado' || p.s.status === 'proximo')
          .map(p => ({ st: p.s.status, nome: p.item.nome, det: prazo(p.s), acao: 'feito', id: p.item.id })),
        ...documentos().map(d => ({ d, s: C.situacaoDocumento(d, hoje()) }))
          .filter(x => x.s.status === 'atrasado' || x.s.status === 'proximo')
          .map(x => ({ st: x.s.status, nome: x.d.nome, det: (x.s.faltaDias < 0 ? 'venceu em ' : 'vence em ') + dataBR(x.d.vence), acao: 'editar-doc', id: x.d.id }))
      ].sort((a, b) => ORDEM.indexOf(a.st) - ORDEM.indexOf(b.st));
      const semRegistro = plano().filter(p => p.s.status === 'sem-registro').length;
      const ultimos = [...regs].sort((a, b) => b.data.localeCompare(a.data) || b.km - a.km).slice(0, 4);
      return `<div class="hodometro"><small>Quilometragem atual</small><strong>${km(C.kmAtual(v, dados.registros))}</strong>${botao('Atualizar', 'km', '', 'claro')}</div>
        <div class="blocos">${bloco('Gasto no mês', dinheiro(gastoMes))}${bloco('Consumo médio', media ? num(media, 1) + ' km/L' : '—')}</div>
        ${cartao('Alertas', alertas.length ? `<ul>${alertas.map(a => `<li><button type="button" class="linha" data-acao="${a.acao}" data-id="${esc(a.id)}">
          <span class="meio"><b>${esc(a.nome)}</b><small>${esc(a.det)}</small></span>${selo(a.st)}</button></li>`).join('')}</ul>` : vazio('Nada vencido ou perto de vencer.'))}
        ${semRegistro ? `<p class="dica">${semRegistro} item(ns) do plano ainda sem data da última troca. ${botao('Completar', 'ir-plano', '', 'link')}</p>` : ''}
        ${cartao('Últimos lançamentos', ultimos.length ? `<ul>${ultimos.map(linhaRegistro).join('')}</ul>` : vazio('Toque em + para lançar o primeiro.'))}`;
    },

    historico() {
      const lista = registros().filter(r => filtro === 'todos' || r.tipo === filtro).sort((a, b) => b.data.localeCompare(a.data) || b.km - a.km);
      const chips = [['todos', 'Tudo'], ...Object.entries(TIPOS).map(([k, t]) => [k, t[1]])]
        .map(([k, t]) => botao(t, 'filtro', k, 'chip' + (filtro === k ? ' marcado' : ''))).join('');
      return `<div class="chips">${chips}</div>` + cartao(`Histórico (${lista.length})`, lista.length ? `<ul>${lista.map(linhaRegistro).join('')}</ul>` : vazio('Nenhum lançamento.'));
    },

    plano() {
      const linhas = plano().map(({ item, s }) => `<li class="item-plano">
        <div class="topo-item"><b>${esc(item.nome)}</b>${selo(s.status)}</div>
        <div class="trilho"><span class="${s.status}" style="width:${Math.min(100, s.uso * 100)}%"></span></div>
        <small>${esc(prazo(s))}</small>
        <small class="fraco">A cada ${[item.km && km(item.km), item.meses && item.meses + ' meses'].filter(Boolean).join(' ou ')}${s.ult.data ? ' · última: ' + dataBR(s.ult.data) : ''}</small>
        <div class="acoes">${botao('Registrar serviço', 'feito', item.id)}${botao('Ajustar', 'editar-item', item.id, 'claro')}</div></li>`).join('');
      const check = CHECKLIST.map((t, i) => `<label class="marcar"><input type="checkbox" data-check="${i}" ${dados.checklist.includes(i) ? 'checked' : ''}> ${t}</label>`).join('');
      return `<p class="dica">Intervalos sugeridos e genéricos. Confira o manual do seu carro e ajuste cada item.</p>
        ${cartao('Plano de manutenção', `<ul>${linhas}</ul>`, botao('+ Item', 'novo-item', '', 'claro'))}
        ${cartao('Checklist antes de viajar', check, botao('Limpar', 'limpar-check', '', 'claro'))}`;
    },

    docs() {
      const lista = documentos().sort((a, b) => (a.vence || '9').localeCompare(b.vence || '9'));
      return cartao('Documentos e vencimentos', lista.length ? `<ul>${lista.map(d => {
        const s = C.situacaoDocumento(d, hoje());
        return `<li><button type="button" class="linha" data-acao="editar-doc" data-id="${esc(d.id)}">
          <span class="icone">📄</span><span class="meio"><b>${esc(d.nome)}</b><small>${d.vence ? 'Vence em ' + dataBR(d.vence) : 'Sem vencimento'}${d.foto ? ' · 📎' : ''}</small></span>${selo(s.status)}</button></li>`;
      }).join('')}</ul>` : vazio('Guarde CNH, CRLV, seguro, garantia… com foto e data de vencimento.'), botao('+ Documento', 'novo-doc', '', 'claro'));
    },

    relatorios() {
      const v = veiculo(), regs = registros(), trechos = C.consumos(dados.registros, v.id);
      const gastos = regs.filter(C.ehGasto), receitas = C.total(regs.filter(r => r.tipo === 'receita')), totalGasto = C.total(gastos);
      const kms = gastos.concat(regs).map(r => r.km).filter(Boolean).concat(v.kmInicial || []);
      const rodado = kms.length ? Math.max(...kms) - Math.min(...kms) : 0;
      const anual = C.estimativaAnual(dados.registros, v.id, hoje());
      const meses = C.gastosPorMes(dados.registros, v.id, hoje(), 6).map(m => ({ r: m.mes.slice(5) + '/' + m.mes.slice(2, 4), v: m.valor }));
      const cons = trechos.slice(-8).map(t => ({ r: dataBR(t.data).slice(0, 5), v: t.kml }));
      const porTipo = ['abastecimento', 'manutencao', 'despesa'].map(t => [TIPOS[t][1], C.total(regs.filter(r => r.tipo === t))]);
      return `<div class="blocos">
          ${bloco('Gasto total', dinheiro(totalGasto))}${bloco('Custo por km', rodado > 0 ? dinheiro(totalGasto / rodado) : '—')}
          ${bloco('Estimativa por ano', anual ? dinheiro(anual) : '—')}${bloco('Saldo (receitas − gastos)', dinheiro(receitas - totalGasto))}</div>
        ${cartao('Gastos por mês', grafico(meses, dinheiro, 'Gastos dos últimos 6 meses'))}
        ${cartao('Consumo (km/L)', grafico(cons, x => num(x, 1) + ' km/L', 'Consumo nos últimos tanques') + (trechos.length ? '' : vazio('Precisa de dois abastecimentos com tanque cheio.')))}
        ${cartao('Por tipo', `<table>${porTipo.map(([n, val]) => `<tr><td>${n}</td><td>${dinheiro(val)}</td></tr>`).join('')}</table>`)}
        ${cartao('Laudo e arquivos', `<div class="acoes coluna-acoes">
          ${botao('🖨️ Laudo do veículo (PDF)', 'laudo')}${botao('💬 Enviar resumo pelo WhatsApp', 'whats')}
          ${botao('📅 Lembretes no calendário (.ics)', 'ics')}${botao('📊 Exportar planilha (.csv)', 'csv')}</div>`)}
        ${cartao('Seus dados', `<p class="dica">Tudo fica só neste aparelho. Faça backup de vez em quando.</p><div class="acoes coluna-acoes">
          ${botao('Baixar backup', 'backup')}${botao('Restaurar backup', 'restaurar', '', 'claro')}</div><input type="file" id="arquivo" accept=".json,application/json" hidden>`)}`;
    }
  };

  function desenhar() {
    const tem = dados.veiculos.length > 0;
    $('#abas').hidden = $('#mais').hidden = $('#topo-carro').hidden = !tem;
    if (!tem) {
      $('#tela').innerHTML = `<div class="boas-vindas"><h1>🚗 Garagem</h1><p>Abastecimentos, revisões, documentos e lembretes do seu carro em um só lugar.</p>
        ${botao('Cadastrar meu carro', 'novo-veiculo')}${botao('Restaurar backup', 'restaurar', '', 'claro')}
        <input type="file" id="arquivo" accept=".json,application/json" hidden></div>`;
      return;
    }
    const v = veiculo();
    dados.ativo = v.id;
    $('#seletor').innerHTML = dados.veiculos.map(x => `<option value="${esc(x.id)}" ${x.id === v.id ? 'selected' : ''}>${esc(x.nome)}${x.placa ? ' · ' + esc(x.placa) : ''}</option>`).join('');
    document.querySelectorAll('#abas button').forEach(b => b.setAttribute('aria-current', b.dataset.aba === aba ? 'page' : 'false'));
    $('#tela').innerHTML = telas[aba]();
  }

  // ---------- formulários ----------
  const campo = (rotulo, nome, valor = '', extra = 'type="text"') => `<label>${rotulo}<input name="${nome}" value="${esc(valor)}" ${extra}></label>`;
  const numero = (rotulo, nome, valor, extra = '') => campo(rotulo, nome, valor ?? '', `type="number" inputmode="decimal" min="0" step="any" ${extra}`);
  const selecao = (rotulo, nome, opcoes, valor) => `<label>${rotulo}<select name="${nome}">${opcoes.map(o => `<option ${o === valor ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
  const marcar = (rotulo, nome, sim, valor = '') => `<label class="marcar"><input type="checkbox" name="${nome}" value="${esc(valor)}" ${sim ? 'checked' : ''}> ${esc(rotulo)}</label>`;
  const campoFoto = (rotulo, atual) => `<label>${rotulo}<input type="file" name="foto" accept="image/*"></label>
    ${fotoOk(atual) ? `<img class="previa" src="${atual}" alt="Anexo salvo">${marcar('Remover anexo', 'semFoto', false)}` : ''}`;

  // Reduz a foto antes de guardar, para o banco não inchar.
  function reduzirFoto(arquivo) {
    return new Promise((ok, falha) => {
      const url = URL.createObjectURL(arquivo), img = new Image();
      img.onload = () => {
        const f = Math.min(1, 1400 / Math.max(img.width, img.height));
        const t = document.createElement('canvas');
        t.width = img.width * f; t.height = img.height * f;
        t.getContext('2d').drawImage(img, 0, 0, t.width, t.height);
        URL.revokeObjectURL(url);
        ok(t.toDataURL('image/jpeg', 0.75));
      };
      img.onerror = () => { URL.revokeObjectURL(url); falha(new Error('imagem')); };
      img.src = url;
    });
  }

  function formulario(titulo, corpo, aoSalvar, aoExcluir) {
    const d = $('#dialogo');
    d.innerHTML = `<form><h2>${titulo}</h2>${corpo}<div class="rodape">
      ${aoExcluir ? '<button type="button" class="perigo" id="excluir">Excluir</button>' : ''}
      <button type="button" class="claro" id="cancelar">Cancelar</button><button type="submit">Salvar</button></div></form>`;
    const f = d.querySelector('form');
    $('#cancelar').onclick = () => d.close();
    if (aoExcluir) $('#excluir').onclick = () => {
      if (!confirm('Excluir de vez?')) return;
      aoExcluir(); salvar(); d.close(); desenhar();
    };
    f.onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(f);
      const v = Object.fromEntries(fd);
      v.todos = nome => fd.getAll(nome);
      try {
        v.foto = v.foto && v.foto.size ? await reduzirFoto(v.foto) : null;
      } catch { return aviso('Não consegui ler essa imagem.'); }
      const erro = aoSalvar(v);
      if (erro) return aviso(erro);
      salvar(); d.close(); desenhar(); aviso('Salvo.');
    };
    d.showModal();
    return f;
  }

  const n = t => t === '' || t === undefined ? null : Number(t);
  const anexo = (v, antigo) => v.foto || (v.semFoto !== undefined ? null : antigo || null);

  function formVeiculo(v) {
    formulario(v ? 'Editar veículo' : 'Novo veículo',
      campo('Nome (como você chama o carro)', 'nome', v?.nome, 'type="text" required maxlength="40"') +
      campo('Marca e modelo', 'modelo', v?.modelo) + numero('Ano', 'ano', v?.ano) +
      campo('Placa', 'placa', v?.placa, 'type="text" maxlength="8"') +
      numero('Quilometragem atual', 'km', v ? C.kmAtual(v, dados.registros) : '', 'required'),
      f => {
        const alvo = v || { id: novoId(), plano: C.planoPadrao(), kmInicial: n(f.km) };
        const mudou = !v || n(f.km) !== C.kmAtual(v, dados.registros);
        Object.assign(alvo, { nome: f.nome.trim(), modelo: f.modelo.trim(), ano: n(f.ano), placa: f.placa.trim().toUpperCase() });
        if (mudou) { alvo.km = n(f.km); alvo.kmData = hoje(); }
        if (!v) { dados.veiculos.push(alvo); dados.ativo = alvo.id; aba = 'inicio'; }
      },
      v && (() => {
        dados.veiculos = dados.veiculos.filter(x => x.id !== v.id);
        dados.registros = dados.registros.filter(r => r.veiculo !== v.id);
        dados.documentos = dados.documentos.filter(d => d.veiculo !== v.id);
        dados.ativo = dados.veiculos[0]?.id || null;
      }));
  }

  function formRegistro(tipo, antigo, itensMarcados = []) {
    const v = veiculo(), r = antigo || {};
    const base = campo('Data', 'data', r.data || hoje(), `type="date" required max="${hoje()}"`) +
      numero('Quilometragem', 'km', r.km ?? C.kmAtual(v, dados.registros), tipo === 'abastecimento' || tipo === 'manutencao' ? 'required' : '');
    let corpo = base;
    if (tipo === 'abastecimento') {
      const ultimo = [...registros()].reverse().find(x => x.tipo === 'abastecimento');
      corpo += selecao('Combustível', 'combustivel', COMBUSTIVEIS, r.combustivel || ultimo?.combustivel) +
        numero('Preço por litro (R$)', 'preco', r.preco) + numero('Litros', 'litros', r.litros, 'required') +
        numero('Valor total (R$)', 'valor', r.valor, 'required') +
        marcar('Completei o tanque', 'cheio', r.cheio ?? true) + marcar('Esqueci de lançar o abastecimento anterior', 'perdeuAnterior', r.perdeuAnterior) +
        campo('Posto', 'local', r.local);
    } else if (tipo === 'manutencao') {
      const marcados = r.itens || itensMarcados;
      corpo += `<fieldset><legend>O que foi feito (atualiza o plano)</legend>${v.plano.map(i => marcar(i.nome, 'itens', marcados.includes(i.id), i.id)).join('')}</fieldset>` +
        campo('Descrição', 'descricao', r.descricao ?? v.plano.filter(i => marcados.includes(i.id)).map(i => i.nome).join(', ')) +
        numero('Valor total (R$)', 'valor', r.valor) + campo('Oficina', 'local', r.local) + campoFoto('Nota ou comprovante (foto)', r.foto);
    } else {
      corpo += (tipo === 'despesa' ? selecao('Categoria', 'categoria', CATEGORIAS, r.categoria) : selecao('Categoria', 'categoria', ['Corridas', 'Frete', 'Reembolso', 'Outros'], r.categoria)) +
        campo('Descrição', 'descricao', r.descricao) + numero('Valor (R$)', 'valor', r.valor, 'required') + campo('Local', 'local', r.local) +
        campoFoto('Comprovante (foto)', r.foto);
    }
    const f = formulario(`${TIPOS[tipo][0]} ${TIPOS[tipo][1]}`, corpo, x => {
      const novo = { id: r.id || novoId(), veiculo: v.id, tipo, data: x.data, km: n(x.km) || 0, valor: n(x.valor) || 0, local: (x.local || '').trim() };
      if (tipo === 'abastecimento') {
        if (!(n(x.litros) > 0)) return 'Informe os litros.';
        Object.assign(novo, { combustivel: x.combustivel, litros: n(x.litros), preco: n(x.preco), cheio: 'cheio' in x, perdeuAnterior: 'perdeuAnterior' in x });
      } else {
        novo.descricao = (x.descricao || '').trim();
        novo.foto = anexo(x, r.foto);
        if (tipo === 'manutencao') novo.itens = x.todos('itens');
        else novo.categoria = x.categoria;
      }
      const i = dados.registros.findIndex(a => a.id === novo.id);
      if (i < 0) dados.registros.push(novo); else dados.registros[i] = novo;
    }, antigo && (() => { dados.registros = dados.registros.filter(a => a.id !== antigo.id); }));

    if (tipo === 'abastecimento') {   // preencha dois campos e o terceiro é calculado
      const { preco, litros, valor } = f.elements;
      const calc = (alvo, x) => { if (Number.isFinite(x) && x > 0) alvo.value = x.toFixed(2); };
      preco.oninput = () => litros.value ? calc(valor, preco.value * litros.value) : calc(litros, valor.value / preco.value);
      litros.oninput = () => preco.value ? calc(valor, preco.value * litros.value) : calc(preco, valor.value / litros.value);
      valor.oninput = () => preco.value ? calc(litros, valor.value / preco.value) : calc(preco, valor.value / litros.value);
    }
  }

  function formItem(item) {
    formulario(item ? 'Ajustar item' : 'Novo item do plano',
      campo('Nome', 'nome', item?.nome, 'type="text" required') +
      numero('Repetir a cada quantos km', 'km', item?.km) + numero('Ou a cada quantos meses', 'meses', item?.meses, 'step="1"') +
      '<p class="dica">Última vez feito antes de usar o app (opcional):</p>' +
      numero('Km na época', 'baseKm', item?.baseKm) + campo('Data', 'baseData', item?.baseData || '', `type="date" max="${hoje()}"`),
      f => {
        const dadosItem = { nome: f.nome.trim(), km: n(f.km) || null, meses: Math.round(n(f.meses)) || null, baseKm: n(f.baseKm), baseData: f.baseData || null };
        if (!dadosItem.km && !dadosItem.meses) return 'Informe um intervalo em km ou meses.';
        if (item) Object.assign(item, dadosItem);
        else veiculo().plano.push({ id: novoId(), ...dadosItem });
      },
      item && (() => { veiculo().plano = veiculo().plano.filter(i => i.id !== item.id); }));
  }

  function formDocumento(doc) {
    formulario(doc ? 'Editar documento' : 'Novo documento',
      campo('Nome (CNH, CRLV, Seguro…)', 'nome', doc?.nome, 'type="text" required list="tipos-doc"') +
      '<datalist id="tipos-doc"><option>CNH</option><option>CRLV (licenciamento)</option><option>Seguro</option><option>IPVA</option><option>Garantia</option></datalist>' +
      campo('Vencimento', 'vence', doc?.vence || '', 'type="date"') + campo('Observação', 'obs', doc?.obs) + campoFoto('Foto do documento', doc?.foto),
      f => {
        const novo = { id: doc?.id || novoId(), veiculo: veiculo().id, nome: f.nome.trim(), vence: f.vence || null, obs: f.obs.trim(), foto: anexo(f, doc?.foto) };
        const i = dados.documentos.findIndex(d => d.id === novo.id);
        if (i < 0) dados.documentos.push(novo); else dados.documentos[i] = novo;
      },
      doc && (() => { dados.documentos = dados.documentos.filter(d => d.id !== doc.id); }));
  }

  function menuNovo() {
    const d = $('#dialogo');
    d.innerHTML = `<div class="menu"><h2>Novo lançamento</h2>${Object.entries(TIPOS).map(([k, t]) => botao(`${t[0]} ${t[1]}`, 'novo', k)).join('')}
      ${botao('📍 Atualizar quilometragem', 'km')}${botao('Cancelar', 'fechar', '', 'claro')}</div>`;
    d.showModal();
  }

  // ---------- exportações ----------
  function baixar(nome, tipo, conteudo) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    a.download = nome;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function exportarCsv() {
    // Células que começam com = + - @ ganham apóstrofo para a planilha não executar como fórmula.
    const cel = t => { let s = String(t ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const dec = x => x == null ? '' : String(x).replace('.', ',');
    const linhas = [['Data', 'Tipo', 'Km', 'Valor', 'Litros', 'Preço/L', 'Combustível ou categoria', 'Descrição', 'Local'].map(cel).join(';')];
    [...registros()].sort((a, b) => a.data.localeCompare(b.data)).forEach(r => linhas.push(
      [cel(dataBR(r.data)), cel(TIPOS[r.tipo][1]), dec(r.km), dec(r.valor), dec(r.litros), dec(r.preco), cel(r.combustivel || r.categoria), cel(r.descricao), cel(r.local)].join(';')));
    baixar('garagem.csv', 'text/csv;charset=utf-8', '\ufeff' + linhas.join('\r\n'));
  }

  function exportarIcs() {
    const txt = t => String(t).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
    const eventos = [
      ...plano().filter(p => p.s.previsao).map(p => ({ id: p.item.id, data: p.s.previsao, nome: p.item.nome, det: prazo(p.s) })),
      ...documentos().filter(d => d.vence).map(d => ({ id: d.id, data: d.vence, nome: 'Vence: ' + d.nome, det: d.obs || '' }))
    ];
    if (!eventos.length) return aviso('Ainda não há datas para agendar. Complete o plano ou os documentos.');
    const agora = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
    const corpo = eventos.map(e => {
      const data = e.data < hoje() ? hoje() : e.data;
      return ['BEGIN:VEVENT', `UID:${veiculo().id}-${e.id}@garagem`, `DTSTAMP:${agora}`, `DTSTART;VALUE=DATE:${data.replace(/-/g, '')}`,
        `SUMMARY:${txt('🚗 ' + e.nome + ' (' + veiculo().nome + ')')}`, `DESCRIPTION:${txt(e.det)}`,
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Lembrete', 'TRIGGER:-P7D', 'END:VALARM', 'END:VEVENT'].join('\r\n');
    });
    baixar('lembretes-garagem.ics', 'text/calendar;charset=utf-8', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Garagem//PT-BR', ...corpo, 'END:VCALENDAR'].join('\r\n'));
  }

  function enviarWhats() {
    const v = veiculo();
    const pend = plano().filter(p => p.s.status === 'atrasado' || p.s.status === 'proximo');
    const texto = [`*${v.nome}* ${v.modelo || ''} — ${km(C.kmAtual(v, dados.registros))}`, '',
      pend.length ? 'Para fazer:' : 'Manutenções em dia pelos registros.',
      ...pend.map(p => `${STATUS[p.s.status][0]} ${p.item.nome}: ${prazo(p.s)}`)].join('\n');
    window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener');
  }

  function laudo() {
    const v = veiculo();
    const manut = registros().filter(r => r.tipo === 'manutencao').sort((a, b) => b.data.localeCompare(a.data));
    $('#laudo').innerHTML = `<h1>Laudo de manutenção</h1>
      <p><b>${esc(v.nome)}</b> · ${esc(v.modelo)} ${esc(v.ano || '')} · Placa ${esc(v.placa || '—')}<br>${km(C.kmAtual(v, dados.registros))} · emitido em ${dataBR(hoje())}</p>
      <h2>Serviços realizados</h2>${manut.length ? `<table><tr><th>Data</th><th>Km</th><th>Serviço</th><th>Oficina</th><th>Valor</th></tr>${manut.map(r =>
        `<tr><td>${dataBR(r.data)}</td><td>${num(r.km)}</td><td>${esc(r.descricao)}</td><td>${esc(r.local)}</td><td>${dinheiro(r.valor)}</td></tr>`).join('')}</table>` : '<p>Nenhum serviço registrado.</p>'}
      <h2>Situação do plano</h2><table><tr><th>Item</th><th>Situação</th><th>Prazo</th></tr>${plano().map(p =>
        `<tr><td>${esc(p.item.nome)}</td><td>${STATUS[p.s.status][1]}</td><td>${esc(prazo(p.s))}</td></tr>`).join('')}</table>
      <p>Informações lançadas pelo proprietário no app Garagem.</p>`;
    window.print();
  }

  function restaurar(arquivo) {
    arquivo.text().then(t => {
      const d = JSON.parse(t);
      const listas = ['veiculos', 'registros', 'documentos', 'checklist'];
      const idOk = x => x && typeof x.id === 'string';
      const dataOk = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
      const valido = d && d.versao === 1 && listas.every(k => Array.isArray(d[k])) &&
        d.veiculos.every(v => idOk(v) && Array.isArray(v.plano) && v.plano.every(idOk)) &&
        d.documentos.every(idOk) &&
        d.registros.every(r => idOk(r) && TIPOS[r.tipo] && dataOk(r.data) && typeof r.km === 'number' && typeof r.valor === 'number' &&
          (r.tipo !== 'abastecimento' || typeof r.litros === 'number'));
      if (!valido) throw new Error('formato');
      if (dados.veiculos.length && !confirm('Substituir todos os dados deste aparelho pelos do backup?')) return;
      dados = d; aba = 'inicio'; salvar(); desenhar(); aviso('Backup restaurado.');
    }).catch(() => aviso('Esse arquivo não é um backup válido do Garagem.'));
  }

  // ---------- eventos ----------
  const acoes = {
    'novo-veiculo': () => formVeiculo(),
    'editar-veiculo': () => formVeiculo(veiculo()),
    novo: id => { $('#dialogo').close(); formRegistro(id); },
    fechar: () => $('#dialogo').close(),
    km: () => {
      if ($('#dialogo').open) $('#dialogo').close();
      const v = veiculo();
      formulario('Atualizar quilometragem', numero('Km no painel', 'km', C.kmAtual(v, dados.registros), 'required'), f => {
        const maiorLancado = Math.max(0, ...registros().map(r => r.km || 0));
        if (n(f.km) < maiorLancado) return `Há um lançamento com ${km(maiorLancado)}. Corrija-o no histórico antes.`;
        v.km = n(f.km); v.kmData = hoje();
      });
    },
    'editar-registro': id => { const r = dados.registros.find(x => x.id === id); formRegistro(r.tipo, r); },
    feito: id => formRegistro('manutencao', null, [id]),
    'novo-item': () => formItem(),
    'editar-item': id => formItem(veiculo().plano.find(i => i.id === id)),
    'novo-doc': () => formDocumento(),
    'editar-doc': id => formDocumento(dados.documentos.find(d => d.id === id)),
    'ir-plano': () => { aba = 'plano'; desenhar(); },
    filtro: id => { filtro = id; desenhar(); },
    'limpar-check': () => { dados.checklist = []; salvar(); desenhar(); },
    laudo, whats: enviarWhats, ics: exportarIcs, csv: exportarCsv,
    backup: () => baixar(`garagem-backup-${hoje()}.json`, 'application/json', JSON.stringify(dados)),
    restaurar: () => $('#arquivo').click()
  };

  document.addEventListener('click', e => {
    const dica = e.target.closest('[data-dica]');
    if (dica) dica.closest('.grafico').querySelector('.leitura').textContent = dica.dataset.dica;
    const a = e.target.closest('[data-acao]');
    if (a) acoes[a.dataset.acao](a.dataset.id);
    const t = e.target.closest('[data-aba]');
    if (t) { aba = t.dataset.aba; desenhar(); window.scrollTo(0, 0); }
  });
  document.addEventListener('mouseover', e => {
    const dica = e.target.closest('[data-dica]');
    if (dica) dica.closest('.grafico').querySelector('.leitura').textContent = dica.dataset.dica;
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'seletor') { dados.ativo = e.target.value; salvar(); desenhar(); }
    else if (e.target.id === 'arquivo' && e.target.files[0]) restaurar(e.target.files[0]);
    else if (e.target.dataset.check !== undefined) {
      const i = Number(e.target.dataset.check);
      dados.checklist = e.target.checked ? [...dados.checklist, i] : dados.checklist.filter(x => x !== i);
      salvar();
    }
  });
  $('#mais').onclick = menuNovo;

  abrirBanco().then(b => { banco = b; return ler(); })
    .then(d => { if (d) dados = d; navigator.storage?.persist?.(); })
    .catch(() => aviso('Este navegador não deixou abrir o armazenamento.'))
    .finally(desenhar);

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
})();
