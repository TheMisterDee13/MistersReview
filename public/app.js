const API_URL = 'http://localhost:3000/api';
let añoActual = 2026;
let mesActual = new Date().getMonth();
let registrosCache = {};
let diaSeleccionado = null;
let todosLosRegistros = [];

// Inicializar la aplicación
document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 Inicializando Mister\'s Review...');
    configurarFechaDefault();
    configurarEventListeners();
    inicializarCalendario();
    crearCalendarioRapido();
    configurarNavegacion();
    cargarTodosRegistros();
    cargarEstadisticas();
});

// ============================================
// NAVEGACIÓN POR SECCIONES
// ============================================

function configurarNavegacion() {
    const botones = document.querySelectorAll('.menu-btn');
    
    botones.forEach(btn => {
        btn.addEventListener('click', () => {
            // Desactivar todos los botones y secciones
            document.querySelectorAll('.menu-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.seccion-contenido').forEach(s => s.classList.remove('active'));
            
            // Activar el botón clickeado
            btn.classList.add('active');
            
            // Mostrar la sección correspondiente
            const seccion = btn.dataset.seccion;
            const seccionElement = document.getElementById(`seccion-${seccion}`);
            if (seccionElement) {
                seccionElement.classList.add('active');
            }
            
            // Si es una sección filtrada, actualizar la lista
            if (seccion === 'peliculas' || seccion === 'series' || seccion === 'deportes' || seccion === 'espectaculos' || seccion === 'youtube' || seccion === 'otro') {
                console.log(`🔄 Actualizando vista de: ${seccion}`);
                actualizarListaFiltrada(seccion);
            }
        });
    });
}

function actualizarListaFiltrada(tipo) {
    const contenedor = document.getElementById(`lista-${tipo}`);
    const contador = document.getElementById(`contador-${tipo}`);
    
    if (!contenedor) {
        console.error(`❌ No se encontró el contenedor lista-${tipo}`);
        return;
    }
    
    const mapeoTipo = {
        'peliculas': 'pelicula',
        'series': 'serie',
        'deportes': 'deporte',
        'espectaculos': 'espectaculo',
        'youtube': 'youtube',
        'otro': 'otro'
    };
    
    const tipoBD = mapeoTipo[tipo] || tipo;
    const registrosFiltrados = todosLosRegistros.filter(r => r.tipo === tipoBD);
    console.log(`📋 Mostrando ${registrosFiltrados.length} ${tipo} (filtro: ${tipoBD})`);
    
    if (contador) {
        contador.textContent = registrosFiltrados.length;
    }
    
    if (registrosFiltrados.length === 0) {
        const nombres = {
            'peliculas': 'películas',
            'series': 'series',
            'deportes': 'eventos deportivos',
            'espectaculos': 'espectáculos',
            'youtube': 'videos de YouTube',
            'otro': 'contenido'
        };
        contenedor.innerHTML = `
            <div class="mensaje-vacio">
                <i class="fas fa-inbox"></i>
                No hay ${nombres[tipo]} registradas
            </div>
        `;
        return;
    }
    
    // ============================================
    // LÓGICA ESPECIAL PARA SERIES (VISTA JERÁRQUICA)
    // ============================================
    if (tipo === 'series') {
        // Agrupar por serie y temporada
        const seriesMap = {};
        
        registrosFiltrados.forEach(registro => {
            const key = `${registro.titulo}|${registro.temporada || 0}`;
            if (!seriesMap[key]) {
                seriesMap[key] = {
                    titulo: registro.titulo,
                    temporada: registro.temporada || 0,
                    episodios: []
                };
            }
            seriesMap[key].episodios.push(registro);
        });
        
        // Ordenar las series por título
        const seriesArray = Object.values(seriesMap).sort((a, b) => a.titulo.localeCompare(b.titulo));
        
        contenedor.innerHTML = seriesArray.map((serie, index) => {
            // Ordenar episodios por número
            const episodiosOrdenados = serie.episodios.sort((a, b) => (a.episodio || 0) - (b.episodio || 0));
            
            const totalEpisodios = episodiosOrdenados.length;
            const maxCalificacion = Math.max(...episodiosOrdenados.map(e => e.calificacion || 0));
            
            // Calcular rango de fechas
            const fechas = episodiosOrdenados.map(e => new Date(e.fecha));
            const fechaInicio = new Date(Math.min(...fechas));
            const fechaFin = new Date(Math.max(...fechas));
            
            const formatoFecha = (fecha) => {
                return fecha.toLocaleDateString('es-ES', { 
                    day: 'numeric', 
                    month: 'long', 
                    year: 'numeric' 
                });
            };
            
            // Calcular días de diferencia
            const diffTime = Math.abs(fechaFin - fechaInicio);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            const rangoDias = diffDays === 0 ? '1 día' : `${diffDays + 1} días`;
            
            // Generar ID único para el acordeón
            const accordionId = `serie-${index}-${Date.now()}`;
            
            return `
                <div class="registro-item serie-agrupada">
                    <div class="registro-info">
                        <div class="registro-header">
                            <span class="tipo-badge serie"><i class="fas fa-tv"></i> Serie</span>
                            <span class="episodios-total">${totalEpisodios} episodios</span>
                        </div>
                        <div class="titulo-principal">${serie.titulo}</div>
                        ${serie.temporada > 0 ? `<div class="temporada-info"><i class="fas fa-layer-group"></i> Temporada ${serie.temporada}</div>` : ''}
                        <div class="rango-fechas">
                            <i class="fas fa-calendar-alt"></i> 
                            ${formatoFecha(fechaInicio)} → ${formatoFecha(fechaFin)} 
                            <span class="rango-dias">(${rangoDias})</span>
                        </div>
                        <div class="calificacion">${'<i class="fas fa-star"></i>'.repeat(Math.min(maxCalificacion, 5))}</div>
                        
                        <button class="btn-accordion" onclick="toggleAccordion('${accordionId}')">
                            <i class="fas fa-chevron-down"></i> Ver episodios (${totalEpisodios})
                        </button>
                        
                        <div id="${accordionId}" class="episodios-lista" style="display:none;">
                            ${episodiosOrdenados.map(episodio => {
                                const fechaEp = new Date(episodio.fecha);
                                const fechaFormateada = fechaEp.toLocaleDateString('es-ES', { 
                                    day: 'numeric', 
                                    month: 'short', 
                                    year: 'numeric' 
                                });
                                return `
                                    <div class="episodio-item">
                                        <span class="episodio-numero"><i class="fas fa-play-circle"></i> Ep. ${episodio.episodio || '?'}</span>
                                        <span class="episodio-fecha"><i class="fas fa-calendar-day"></i> ${fechaFormateada}</span>
                                        <span class="episodio-calificacion">${'<i class="fas fa-star" style="font-size:0.8em;"></i>'.repeat(episodio.calificacion || 0)}</span>
                                        ${episodio.comentario ? `<span class="episodio-comentario">${episodio.comentario.length > 100 ? episodio.comentario.substring(0, 100) + '...' : episodio.comentario}</span>` : ''}
                                        ${episodio.plataforma ? `<span class="episodio-plataforma"><i class="fas fa-globe"></i> ${episodio.plataforma}</span>` : ''}
                                        <div class="acciones-episodio">
                                            <button class="btn-editar btn-episodio" onclick="editarRegistro(${episodio.id})"><i class="fas fa-edit"></i></button>
                                            <button class="btn-eliminar btn-episodio" onclick="eliminarRegistro(${episodio.id})"><i class="fas fa-trash"></i></button>
                                        </div>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        
        return; // Salir de la función después de mostrar la vista jerárquica
    }
    
    // ============================================
    // VISTA NORMAL PARA OTROS TIPOS
    // ============================================
    contenedor.innerHTML = registrosFiltrados.map(registro => {
        let extraInfo = '';
        
        if (registro.tipo === 'serie' && registro.episodio) {
            extraInfo = `<div class="episodio-info"><i class="fas fa-tv"></i> Episodio ${registro.episodio} ${registro.temporada ? `- Temporada ${registro.temporada}` : ''}</div>`;
        } else if (registro.tipo === 'deporte') {
            extraInfo = `
                <div class="deporte-info">
                    <div><strong>${registro.deporte || 'Deporte'}</strong> - ${registro.competicion || ''}</div>
                    ${registro.equipo_local && registro.equipo_visitante ? 
                        `<div class="equipos"><i class="fas fa-users"></i> ${registro.equipo_local} vs ${registro.equipo_visitante}</div>` : ''}
                    ${registro.resultado ? `<span class="resultado"><i class="fas fa-trophy"></i> ${registro.resultado}</span>` : ''}
                </div>
            `;
        } else if (registro.tipo === 'espectaculo') {
            extraInfo = `<div class="espectaculo-info"><i class="fas fa-music"></i> Espectáculo</div>`;
        } else if (registro.tipo === 'youtube') {
            extraInfo = `<div class="youtube-info"><i class="fab fa-youtube"></i> YouTube</div>`;
        } else if (registro.tipo === 'otro') {
            extraInfo = `<div class="otro-info"><i class="fas fa-ellipsis-h"></i> Otro</div>`;
        }
        
        return `
            <div class="registro-item">
                <div class="registro-info">
                    <div class="registro-header">
                        <span class="fecha-badge"><i class="fas fa-calendar-alt"></i> ${formatearFecha(registro.fecha)}</span>
                        <span class="tipo-badge ${registro.tipo}">${getIconoTipo(registro.tipo)} ${getNombreTipo(registro.tipo)}</span>
                    </div>
                    <div class="titulo-principal">${registro.titulo}</div>
                    ${extraInfo}
                    ${registro.plataforma ? `<div class="plataforma"><i class="fas fa-globe"></i> ${registro.plataforma}</div>` : ''}
                    <div class="calificacion">${'<i class="fas fa-star"></i>'.repeat(registro.calificacion)}</div>
                    ${registro.comentario ? `<div class="comentario"><i class="fas fa-comment"></i> ${registro.comentario.length > 200 ? registro.comentario.substring(0, 200) + '...' : registro.comentario}</div>` : ''}
                </div>
                <div class="acciones-registro">
                    <button class="btn-accion btn-editar" onclick="editarRegistro(${registro.id})" title="Editar"><i class="fas fa-edit"></i></button>
                    <button class="btn-accion btn-eliminar" onclick="eliminarRegistro(${registro.id})" title="Eliminar"><i class="fas fa-trash"></i></button>
                </div>
            </div>
        `;
    }).join('');
}

// ============================================
// FUNCIONES EXISTENTES (actualizadas)
// ============================================

function configurarFechaDefault() {
    const fechaInput = document.getElementById('fecha');
    const hoy = new Date();
    const año = hoy.getFullYear();
    const mes = String(hoy.getMonth() + 1).padStart(2, '0');
    const dia = String(hoy.getDate()).padStart(2, '0');
    fechaInput.value = `${año}-${mes}-${dia}`;
}

function crearCalendarioRapido() {
    const diasSemana = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
    const hoy = new Date();
    const container = document.getElementById('dias-semana');
    
    if (!container) {
        console.error('❌ No se encontró el contenedor dias-semana');
        return;
    }
    
    container.innerHTML = '';
    
    diasSemana.forEach((dia, index) => {
        const btn = document.createElement('button');
        btn.className = 'dia-btn';
        
        const fecha = new Date(hoy);
        fecha.setDate(hoy.getDate() - hoy.getDay() + index + 1);
        
        btn.textContent = `${dia} ${fecha.getDate()}/${fecha.getMonth() + 1}`;
        btn.onclick = () => {
            const año = fecha.getFullYear();
            const mes = String(fecha.getMonth() + 1).padStart(2, '0');
            const diaNum = String(fecha.getDate()).padStart(2, '0');
            document.getElementById('fecha').value = `${año}-${mes}-${diaNum}`;
            // Cambiar a la sección de agregar
            document.querySelector('[data-seccion="agregar"]').click();
        };
        
        if (fecha.toDateString() === hoy.toDateString()) {
            btn.classList.add('hoy');
        }
        
        container.appendChild(btn);
    });
}

function configurarEventListeners() {
    document.getElementById('form-registro').addEventListener('submit', guardarRegistro);
    
    document.getElementById('tipo').addEventListener('change', (e) => {
        const serieExtra = document.querySelector('.serie-extra');
        const deporteExtra = document.querySelector('.deporte-extra');
        
        if (e.target.value === 'serie') {
            serieExtra.style.display = 'grid';
            deporteExtra.style.display = 'none';
            // Cargar la lista de series cuando se selecciona "Serie"
            cargarListaSeries();
            // Por defecto, mostrar "Serie existente"
            seleccionarOpcionSerie('existente');
        } else if (e.target.value === 'deporte') {
            serieExtra.style.display = 'none';
            deporteExtra.style.display = 'block';
        } else {
            serieExtra.style.display = 'none';
            deporteExtra.style.display = 'none';
        }
        
        // Validaciones de campos requeridos
        const deporteSelect = document.getElementById('deporte');
        const competicionInput = document.getElementById('competicion');
        
        if (e.target.value === 'deporte') {
            if (deporteSelect) deporteSelect.required = true;
            if (competicionInput) competicionInput.required = true;
        } else {
            if (deporteSelect) deporteSelect.required = false;
            if (competicionInput) competicionInput.required = false;
        }
    });
    
    document.getElementById('mes-anterior').addEventListener('click', () => cambiarMes(-1));
    document.getElementById('mes-siguiente').addEventListener('click', () => cambiarMes(1));
}

// ============================================
// FUNCIONES PARA SELECTOR DE SERIES
// ============================================

// Variable global para saber si es serie existente o nueva
let opcionSerieActual = 'existente';

function seleccionarOpcionSerie(opcion) {
    opcionSerieActual = opcion;
    
    // Actualizar botones
    document.getElementById('btn-serie-existente').classList.toggle('active', opcion === 'existente');
    document.getElementById('btn-serie-nueva').classList.toggle('active', opcion === 'nueva');
    
    // Mostrar/ocultar campos
    document.getElementById('selector-series-existente').style.display = opcion === 'existente' ? 'block' : 'none';
    document.getElementById('campo-serie-nueva').style.display = opcion === 'nueva' ? 'block' : 'none';
    
    // Limpiar campos
    if (opcion === 'existente') {
        document.getElementById('titulo-serie-nueva').value = '';
        cargarListaSeries();
    } else {
        document.getElementById('serie-existente').value = '';
    }
}

async function cargarListaSeries() {
    try {
        const response = await fetch(`${API_URL}/series/lista`);
        const series = await response.json();
        
        const select = document.getElementById('serie-existente');
        select.innerHTML = '<option value="">Selecciona una serie...</option>';
        
        series.forEach(serie => {
            const option = document.createElement('option');
            option.value = serie.titulo;
            option.textContent = `${serie.titulo} (${serie.total_episodios} episodios, última temp. ${serie.ultima_temporada || '?'})`;
            select.appendChild(option);
        });
        
        console.log(`📺 ${series.length} series cargadas en el selector`);
    } catch (error) {
        console.error('❌ Error cargando series:', error);
    }
}

// Exponer la función globalmente
window.seleccionarOpcionSerie = seleccionarOpcionSerie;

function inicializarCalendario() {
    añoActual = 2026;
    mesActual = new Date().getMonth();
    renderizarCalendario();
}

function cambiarMes(direccion) {
    mesActual += direccion;
    if (mesActual < 0) {
        mesActual = 11;
        añoActual--;
    } else if (mesActual > 11) {
        mesActual = 0;
        añoActual++;
    }
    renderizarCalendario();
}

function renderizarCalendario() {
    const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 
                   'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    
    const mesActualElement = document.getElementById('mes-actual');
    if (mesActualElement) {
        mesActualElement.textContent = `${meses[mesActual]} ${añoActual}`;
    }
    
    const primerDia = new Date(añoActual, mesActual, 1);
    const ultimoDia = new Date(añoActual, mesActual + 1, 0);
    let primerDiaSemana = primerDia.getDay();
    primerDiaSemana = primerDiaSemana === 0 ? 6 : primerDiaSemana - 1;
    
    const diasContainer = document.getElementById('dias-calendario');
    if (!diasContainer) {
        console.error('❌ No se encontró dias-calendario');
        return;
    }
    
    diasContainer.innerHTML = '';
    
    const diasMesAnterior = new Date(añoActual, mesActual, 0).getDate();
    for (let i = primerDiaSemana - 1; i >= 0; i--) {
        const dia = diasMesAnterior - i;
        agregarDiaCalendario(dia, true, true);
    }
    
    for (let dia = 1; dia <= ultimoDia.getDate(); dia++) {
        agregarDiaCalendario(dia, false, false);
    }
    
    const diasRestantes = 42 - (primerDiaSemana + ultimoDia.getDate());
    for (let dia = 1; dia <= diasRestantes; dia++) {
        agregarDiaCalendario(dia, true, false);
    }
}

function agregarDiaCalendario(dia, esOtroMes, esMesAnterior) {
    const diaElement = document.createElement('div');
    diaElement.className = 'dia-calendario';
    if (esOtroMes) diaElement.classList.add('otro-mes');
    
    let fechaDia;
    if (esMesAnterior) {
        fechaDia = new Date(añoActual, mesActual - 1, dia);
    } else if (esOtroMes) {
        fechaDia = new Date(añoActual, mesActual + 1, dia);
    } else {
        fechaDia = new Date(añoActual, mesActual, dia);
    }
    
    const fechaStr = formatearFechaISO(fechaDia);
    
    diaElement.innerHTML = `
        <div class="dia-numero">${dia}</div>
        <div class="dia-indicador" id="ind-${fechaStr}"></div>
    `;
    
    if (registrosCache[fechaStr] && registrosCache[fechaStr].length > 0) {
        diaElement.classList.add('tiene-contenido');
        setTimeout(() => actualizarIndicadoresDia(fechaStr), 10);
    }
    
    diaElement.onclick = () => seleccionarDia(fechaStr, diaElement);
    
    if (diaSeleccionado === fechaStr) {
        diaElement.classList.add('seleccionado');
    }
    
    document.getElementById('dias-calendario').appendChild(diaElement);
}

function actualizarIndicadoresDia(fechaStr) {
    const indicadorElement = document.getElementById(`ind-${fechaStr}`);
    if (!indicadorElement) return;
    
    const registros = registrosCache[fechaStr] || [];
    const tipos = new Set(registros.map(r => r.tipo));
    
    let indicadores = '';
    if (tipos.has('pelicula')) indicadores += '<span class="indicador-pelicula"><i class="fas fa-film"></i></span>';
    if (tipos.has('serie')) indicadores += '<span class="indicador-serie"><i class="fas fa-tv"></i></span>';
    if (tipos.has('deporte')) indicadores += '<span class="indicador-deporte"><i class="fas fa-futbol"></i></span>';
    if (tipos.has('espectaculo')) indicadores += '<span class="indicador-espectaculo"><i class="fas fa-music"></i></span>';
    if (tipos.has('youtube')) indicadores += '<span class="indicador-youtube"><i class="fab fa-youtube"></i></span>';
    if (tipos.has('otro')) indicadores += '<span class="indicador-otro"><i class="fas fa-ellipsis-h"></i></span>';

    indicadorElement.innerHTML = indicadores;
}

function seleccionarDia(fechaStr, elemento) {
    document.querySelectorAll('.dia-calendario').forEach(d => d.classList.remove('seleccionado'));
    elemento.classList.add('seleccionado');
    diaSeleccionado = fechaStr;
    mostrarContenidoDia(fechaStr);
}

function mostrarContenidoDia(fechaStr) {
    const container = document.getElementById('contenido-dia-seleccionado');
    if (!container) return;
    
    const registros = registrosCache[fechaStr] || [];
    
    if (registros.length === 0) {
        container.innerHTML = '<div class="dia-vacio"><i class="fas fa-inbox"></i> No hay contenido registrado para este día</div>';
        return;
    }
    
    container.innerHTML = registros.map(registro => {
        let extraInfo = '';
        
        if (registro.tipo === 'serie' && registro.episodio) {
            extraInfo = `<div class="episodio-info"><i class="fas fa-tv"></i> ${registro.episodio} ${registro.temporada ? `- T${registro.temporada}` : ''}</div>`;
        } else if (registro.tipo === 'deporte') {
            extraInfo = `
                <div class="deporte-info">
                    <div><strong>${registro.deporte || 'Deporte'}</strong> - ${registro.competicion || ''}</div>
                    ${registro.equipo_local && registro.equipo_visitante ? 
                        `<div class="equipos"><i class="fas fa-users"></i> ${registro.equipo_local} vs ${registro.equipo_visitante}</div>` : ''}
                    ${registro.resultado ? `<span class="resultado"><i class="fas fa-trophy"></i> ${registro.resultado}</span>` : ''}
                </div>
            `;
        }
        
        return `
            <div class="contenido-dia-item ${registro.tipo}">
                <div class="registro-header">
                    <span class="tipo-badge ${registro.tipo}">${getIconoTipo(registro.tipo)} ${getNombreTipo(registro.tipo)}</span>
                    <span class="calificacion">${'<i class="fas fa-star"></i>'.repeat(registro.calificacion)}</span>
                </div>
                <div class="titulo-principal">${registro.titulo}</div>
                ${extraInfo}
                ${registro.plataforma ? `<div class="plataforma"><i class="fas fa-globe"></i> ${registro.plataforma}</div>` : ''}
                ${registro.comentario ? `<div class="comentario"><i class="fas fa-comment"></i> ${registro.comentario.length > 200 ? registro.comentario.substring(0, 200) + '...' : registro.comentario}</div>` : ''}
                <div class="acciones-registro" style="margin-top:10px;">
                    <button class="btn-editar" onclick="editarRegistro(${registro.id})" style="width:auto;padding:5px 15px;"><i class="fas fa-edit"></i></button>
                    <button class="btn-eliminar" onclick="eliminarRegistro(${registro.id})" style="width:auto;padding:5px 15px;"><i class="fas fa-trash"></i></button>
                </div>
            </div>
        `;
    }).join('');
}

function getIconoTipo(tipo) {
    const iconos = { 
        'pelicula': '<i class="fas fa-film"></i>', 
        'serie': '<i class="fas fa-tv"></i>', 
        'deporte': '<i class="fas fa-futbol"></i>',
        'espectaculo': '<i class="fas fa-music"></i>',
        'youtube': '<i class="fab fa-youtube"></i>',
        'otro': '<i class="fas fa-ellipsis-h"></i>'
    };
    return iconos[tipo] || '<i class="fas fa-tag"></i>';
}

function getNombreTipo(tipo) {
    const nombres = { 
        'pelicula': 'Película', 
        'serie': 'Serie', 
        'deporte': 'Deporte',
        'espectaculo': 'Espectáculo',
        'youtube': 'YouTube',
        'otro': 'Otro'
    };
    return nombres[tipo] || tipo;
}

async function guardarRegistro(e) {
    e.preventDefault();
    console.log('💾 Guardando registro...');
    
    const tipo = document.getElementById('tipo').value;
    const registro = {
        fecha: document.getElementById('fecha').value,
        titulo: document.getElementById('titulo').value,
        tipo: tipo,
        calificacion: parseInt(document.getElementById('calificacion').value),
        comentario: document.getElementById('comentario').value || null,
        plataforma: document.getElementById('plataforma').value || null
    };
    
    if (tipo === 'serie') {
        // Determinar el título de la serie
        let tituloSerie;
        if (opcionSerieActual === 'existente') {
            tituloSerie = document.getElementById('serie-existente').value;
            if (!tituloSerie) {
                alert('❌ Por favor, selecciona una serie existente');
                return;
            }
        } else {
            tituloSerie = document.getElementById('titulo-serie-nueva').value.trim();
            if (!tituloSerie) {
                alert('❌ Por favor, escribe el nombre de la nueva serie');
                return;
            }
            // Si es nueva serie, usar el título como valor
            registro.titulo = tituloSerie;
        }
        
        // Si es serie existente, usar el título seleccionado
        if (opcionSerieActual === 'existente') {
            registro.titulo = tituloSerie;
        }
        
        // Temporada y episodio como números
        registro.temporada = parseInt(document.getElementById('temporada').value) || null;
        registro.episodio = parseInt(document.getElementById('episodio').value) || null;
        
        // Validar que si hay episodio, también haya temporada
        if (registro.episodio && !registro.temporada) {
            alert('❌ Si indicas un episodio, también debes indicar la temporada');
            return;
        }
    } else if (tipo === 'deporte') {
        registro.deporte = document.getElementById('deporte').value;
        registro.competicion = document.getElementById('competicion').value;
        registro.equipo_local = document.getElementById('equipo_local').value || null;
        registro.equipo_visitante = document.getElementById('equipo_visitante').value || null;
        registro.resultado = document.getElementById('resultado').value || null;
    }
    
    try {
        const response = await fetch(`${API_URL}/registros`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(registro)
        });
        
        if (response.ok) {
            document.getElementById('form-registro').reset();
            configurarFechaDefault();
            document.querySelector('.serie-extra').style.display = 'none';
            document.querySelector('.deporte-extra').style.display = 'none';
            
            // Cambiar a la sección de inicio después de guardar
            document.querySelectorAll('.menu-btn').forEach(b => b.classList.remove('active'));
            document.querySelector('[data-seccion="inicio"]').classList.add('active');
            document.querySelectorAll('.seccion-contenido').forEach(s => s.classList.remove('active'));
            document.getElementById('seccion-inicio').classList.add('active');
            
            await cargarTodosRegistros();
            cargarEstadisticas();
            renderizarCalendario();
            
            mostrarModalConfirmacion('success', '¡Registro guardado!', 'El registro se ha agregado correctamente.');
        } else {
            const error = await response.json();
            console.error('Error del servidor:', error);
            mostrarModalConfirmacion('error', 'Error al guardar', error.error || 'Error desconocido');
        }
    } catch (error) {
        console.error('Error:', error);
        mostrarModalConfirmacion('error', 'Error', 'No se pudo guardar el registro');
    }
}

async function cargarTodosRegistros() {
    try {
        console.log('📥 Cargando registros...');
        const response = await fetch(`${API_URL}/registros/todos`);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const registros = await response.json();
        console.log(`✅ ${registros.length} registros cargados`);
        
        // Guardar todos los registros para filtrado
        todosLosRegistros = registros;
        
        // Organizar por fecha para el calendario
        registrosCache = {};
        registros.forEach(registro => {
            const fecha = registro.fecha.split('T')[0];
            if (!registrosCache[fecha]) {
                registrosCache[fecha] = [];
            }
            registrosCache[fecha].push(registro);
        });
        
        // Mostrar SOLO los últimos 7 registros en el inicio
        mostrarUltimosRegistros(registros);
        
        // ACTUALIZAR TODAS LAS LISTAS FILTRADAS SIEMPRE
        actualizarListaFiltrada('peliculas');
        actualizarListaFiltrada('series');
        actualizarListaFiltrada('deportes');
        actualizarListaFiltrada('espectaculos');
        actualizarListaFiltrada('youtube');
        actualizarListaFiltrada('otro');
        
        // Actualizar contadores de las secciones
        document.getElementById('contador-peliculas').textContent = registros.filter(r => r.tipo === 'pelicula').length;
        document.getElementById('contador-series').textContent = registros.filter(r => r.tipo === 'serie').length;
        document.getElementById('contador-deportes').textContent = registros.filter(r => r.tipo === 'deporte').length;
        document.getElementById('contador-espectaculos').textContent = registros.filter(r => r.tipo === 'espectaculo').length;
        document.getElementById('contador-youtube').textContent = registros.filter(r => r.tipo === 'youtube').length;
        document.getElementById('contador-otro').textContent = registros.filter(r => r.tipo === 'otro').length;
        
        // Actualizar calendario
        renderizarCalendario();
        if (diaSeleccionado) {
            mostrarContenidoDia(diaSeleccionado);
        }

        // Actualizar el progreso de las metas después de cargar los registros
        actualizarProgresoMetas();
    } catch (error) {
        console.error('❌ Error cargando registros:', error);
        const container = document.getElementById('lista-ultimos');
        if (container) {
            container.innerHTML = '<p style="text-align:center;color:#e74c3c;"><i class="fas fa-exclamation-triangle"></i> Error al cargar los registros</p>';
        }
    }
}

// NUEVA FUNCIÓN: Mostrar solo los últimos 7 registros
function mostrarUltimosRegistros(registros) {
    const container = document.getElementById('lista-ultimos');
    
    if (!container) {
        console.error('❌ No se encontró el contenedor lista-ultimos');
        return;
    }
    
    // Ordenar por fecha (más reciente primero) y tomar solo 7
    const ultimos = [...registros]
        .sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
        .slice(0, 7);
    
    console.log(`📋 Mostrando ${ultimos.length} registros más recientes en el inicio`);
    
    if (ultimos.length === 0) {
        container.innerHTML = '<p style="text-align:center;color:#6b9e7a;"><i class="fas fa-inbox"></i> Aún no hay registros. ¡Agrega tu primer visionado!</p>';
        return;
    }
    
    container.innerHTML = ultimos.map(registro => {
        let extraInfo = '';
        
        if (registro.tipo === 'serie' && registro.episodio) {
            extraInfo = `<div class="episodio-info"><i class="fas fa-tv"></i> ${registro.episodio} ${registro.temporada ? `- T${registro.temporada}` : ''}</div>`;
        } else if (registro.tipo === 'deporte') {
            extraInfo = `
                <div class="deporte-info">
                    <div><strong>${registro.deporte || 'Deporte'}</strong> - ${registro.competicion || ''}</div>
                    ${registro.equipo_local && registro.equipo_visitante ? 
                        `<div class="equipos"><i class="fas fa-users"></i> ${registro.equipo_local} vs ${registro.equipo_visitante}</div>` : ''}
                    ${registro.resultado ? `<span class="resultado"><i class="fas fa-trophy"></i> ${registro.resultado}</span>` : ''}
                </div>
            `;
        }
        
        return `
            <div class="registro-item">
                <div class="registro-info">
                    <div class="registro-header">
                        <span class="fecha-badge"><i class="fas fa-calendar-alt"></i> ${formatearFecha(registro.fecha)}</span>
                        <span class="tipo-badge ${registro.tipo}">${getIconoTipo(registro.tipo)} ${getNombreTipo(registro.tipo)}</span>
                    </div>
                    <div class="titulo-principal">${registro.titulo}</div>
                    ${extraInfo}
                    ${registro.plataforma ? `<div class="plataforma"><i class="fas fa-globe"></i> ${registro.plataforma}</div>` : ''}
                    <div class="calificacion">${'<i class="fas fa-star"></i>'.repeat(registro.calificacion)}</div>
                    ${registro.comentario ? `<div class="comentario"><i class="fas fa-comment"></i> ${registro.comentario.length > 200 ? registro.comentario.substring(0, 200) + '...' : registro.comentario}</div>` : ''}
                </div>
                <div class="acciones-registro">
                    <button class="btn-accion btn-editar" onclick="editarRegistro(${registro.id})" title="Editar"><i class="fas fa-edit"></i></button>
                    <button class="btn-accion btn-eliminar" onclick="eliminarRegistro(${registro.id})" title="Eliminar"><i class="fas fa-trash"></i></button>
                </div>
            </div>
        `;
    }).join('');
}

function formatearFecha(fechaStr) {
    const fecha = new Date(fechaStr);
    return fecha.toLocaleDateString('es-ES', { 
        weekday: 'short', 
        day: 'numeric', 
        month: 'short' 
    });
}

async function cargarEstadisticas() {
    try {
        const response = await fetch(`${API_URL}/estadisticas/${añoActual}`);
        const stats = await response.json();
        
        document.getElementById('total-registros').textContent = stats.total || 0;
        document.getElementById('total-peliculas').textContent = stats.peliculas || 0;
        document.getElementById('total-series').textContent = stats.series || 0;
        
        const statsContainer = document.getElementById('estadisticas');
        let deportesSpan = document.getElementById('total-deportes');
        
        if (!deportesSpan) {
            deportesSpan = document.createElement('span');
            deportesSpan.id = 'total-deportes';
            statsContainer.appendChild(deportesSpan);
        }
        
        deportesSpan.innerHTML = `<i class="fas fa-futbol"></i> Deportes: <strong>${stats.deportes || 0}</strong>`;
        document.getElementById('promedio').textContent = stats.promedio || '0.0';
    } catch (error) {
        console.error('Error:', error);
    }
}

function formatearFechaISO(fecha) {
    const año = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${año}-${mes}-${dia}`;
}

// ============================================
// FUNCIÓN PARA ACORDEÓN DE EPISODIOS
// ============================================

function toggleAccordion(id) {
    const elemento = document.getElementById(id);
    const boton = elemento.parentElement.querySelector('.btn-accordion');
    
    if (elemento.style.display === 'none') {
        elemento.style.display = 'block';
        boton.innerHTML = '<i class="fas fa-chevron-up"></i> Ocultar episodios';
        boton.classList.add('active');
    } else {
        elemento.style.display = 'none';
        boton.innerHTML = `<i class="fas fa-chevron-down"></i> Ver episodios (${elemento.querySelectorAll('.episodio-item').length})`;
        boton.classList.remove('active');
    }
}

// ============================================
// FUNCIONES PARA EDITAR REGISTROS
// ============================================

// Función global para abrir el modal de edición
window.editarRegistro = async function(id) {
    try {
        console.log(`✏️ Editando registro ${id}`);
        
        // Buscar el registro en la caché
        const registro = todosLosRegistros.find(r => r.id === id);
        if (!registro) {
            alert('❌ Registro no encontrado');
            return;
        }
        
        // Cargar los datos en el formulario
        cargarDatosEnFormulario(registro);
        
        // Mostrar el modal
        document.getElementById('modal-editar').style.display = 'flex';
        
    } catch (error) {
        console.error('❌ Error al editar:', error);
        alert('❌ Error al cargar los datos para editar');
    }
}

// Función para cargar los datos en el formulario del modal
function cargarDatosEnFormulario(registro) {
    // ID oculto
    document.getElementById('edit-id').value = registro.id;
    
    // Campos básicos
    document.getElementById('edit-fecha').value = registro.fecha;
    document.getElementById('edit-titulo').value = registro.titulo;
    document.getElementById('edit-tipo').value = registro.tipo;
    document.getElementById('edit-calificacion').value = registro.calificacion;
    document.getElementById('edit-plataforma').value = registro.plataforma || '';
    document.getElementById('edit-comentario').value = registro.comentario || '';
    
    // Mostrar/ocultar campos específicos según el tipo
    const serieExtra = document.querySelector('.serie-extra-edit');
    const deporteExtra = document.querySelector('.deporte-extra-edit');
    
    serieExtra.style.display = registro.tipo === 'serie' ? 'grid' : 'none';
    deporteExtra.style.display = registro.tipo === 'deporte' ? 'block' : 'none';
    
    // Campos específicos para series
    if (registro.tipo === 'serie') {
        document.getElementById('edit-temporada').value = registro.temporada || '';
        document.getElementById('edit-episodio').value = registro.episodio || '';
    }
    
    // Campos específicos para deportes
    if (registro.tipo === 'deporte') {
        document.getElementById('edit-deporte').value = registro.deporte || '';
        document.getElementById('edit-competicion').value = registro.competicion || '';
        document.getElementById('edit-equipo_local').value = registro.equipo_local || '';
        document.getElementById('edit-equipo_visitante').value = registro.equipo_visitante || '';
        document.getElementById('edit-resultado').value = registro.resultado || '';
    }
    
    // Disparar el evento change para mostrar/ocultar correctamente
    document.getElementById('edit-tipo').dispatchEvent(new Event('change'));
}

// Función para cerrar el modal
window.cerrarModal = function() {
    document.getElementById('modal-editar').style.display = 'none';
    document.getElementById('form-editar').reset();
}

// Función para actualizar el registro
async function actualizarRegistro(e) {
    e.preventDefault();
    console.log('💾 Actualizando registro...');
    
    const id = parseInt(document.getElementById('edit-id').value);
    const tipo = document.getElementById('edit-tipo').value;
    
    const registro = {
        fecha: document.getElementById('edit-fecha').value,
        titulo: document.getElementById('edit-titulo').value,
        tipo: tipo,
        calificacion: parseInt(document.getElementById('edit-calificacion').value),
        comentario: document.getElementById('edit-comentario').value || null,
        plataforma: document.getElementById('edit-plataforma').value || null
    };
    
    if (tipo === 'serie') {
        registro.temporada = parseInt(document.getElementById('edit-temporada').value) || null;
        registro.episodio = parseInt(document.getElementById('edit-episodio').value) || null;
    } else if (tipo === 'deporte') {
        registro.deporte = document.getElementById('edit-deporte').value || null;
        registro.competicion = document.getElementById('edit-competicion').value || null;
        registro.equipo_local = document.getElementById('edit-equipo_local').value || null;
        registro.equipo_visitante = document.getElementById('edit-equipo_visitante').value || null;
        registro.resultado = document.getElementById('edit-resultado').value || null;
    }
    
    try {
        const response = await fetch(`${API_URL}/registros/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(registro)
        });
        
        if (response.ok) {
            console.log('✅ Registro actualizado');
            cerrarModal();
            
            // Recargar todos los datos
            await cargarTodosRegistros();
            cargarEstadisticas();
            renderizarCalendario();
            
            // Mostrar mensaje de éxito
            mostrarModalConfirmacion('success', '¡Registro actualizado!', 'Los cambios se guardaron correctamente.');
        } else {
            const error = await response.json();
            console.error('Error del servidor:', error);
            mostrarModalConfirmacion('error', 'Error al actualizar', error.error || 'Error desconocido');
        }
    } catch (error) {
        console.error('Error:', error);
        mostrarModalConfirmacion('error', 'Error', 'No se pudo actualizar el registro');
    }
}

// Configurar el evento del formulario de edición
document.addEventListener('DOMContentLoaded', () => {
    
    // Configurar el formulario de edición
    document.getElementById('form-editar').addEventListener('submit', actualizarRegistro);
    
    // Configurar el cambio de tipo en el modal
    document.getElementById('edit-tipo').addEventListener('change', (e) => {
        const serieExtra = document.querySelector('.serie-extra-edit');
        const deporteExtra = document.querySelector('.deporte-extra-edit');
        
        serieExtra.style.display = e.target.value === 'serie' ? 'grid' : 'none';
        deporteExtra.style.display = e.target.value === 'deporte' ? 'block' : 'none';
    });
    
    // Cerrar modal al hacer clic fuera
    document.getElementById('modal-editar').addEventListener('click', (e) => {
        if (e.target === document.getElementById('modal-editar')) {
            cerrarModal();
        }
    });

    // Configurar modo oscuro
    const modoOscuroGuardado = localStorage.getItem('modoOscuro');
    const btnModoOscuro = document.getElementById('btn-modo-oscuro');
    
    if (modoOscuroGuardado === 'true') {
        document.body.classList.add('dark-mode');
        btnModoOscuro.classList.add('modo-oscuro-activo');
        btnModoOscuro.innerHTML = '<i class="fas fa-sun"></i> <span>Modo claro</span>';
    }
    
    btnModoOscuro.addEventListener('click', function() {
        document.body.classList.toggle('dark-mode');
        const isDarkMode = document.body.classList.contains('dark-mode');
        
        if (isDarkMode) {
            this.classList.add('modo-oscuro-activo');
            this.innerHTML = '<i class="fas fa-sun"></i> <span>Modo claro</span>';
            localStorage.setItem('modoOscuro', 'true');
        } else {
            this.classList.remove('modo-oscuro-activo');
            this.innerHTML = '<i class="fas fa-moon"></i> <span>Modo oscuro</span>';
            localStorage.setItem('modoOscuro', 'false');
        }
    });
    
    // Eventos de metas
    document.getElementById('btn-editar-metas').addEventListener('click', abrirModalMetas);
    document.getElementById('btn-cerrar-metas').addEventListener('click', cerrarModalMetas);
    document.getElementById('btn-guardar-metas').addEventListener('click', guardarMetas);

    // Cerrar modal de metas al hacer clic fuera
    document.getElementById('modal-metas').addEventListener('click', function(e) {
        if (e.target === this) {
            cerrarModalMetas();
        }
    });

    // Configurar eventos para calcular total automáticamente
    const inputsMetas = [
        'input-meta-peliculas',
        'input-meta-series', 
        'input-meta-deportes',
        'input-meta-espectaculos',
        'input-meta-youtube'
    ];
    
    inputsMetas.forEach(id => {
        const input = document.getElementById(id);
        if (input) {
            input.addEventListener('input', calcularTotalMetas);
            input.addEventListener('change', calcularTotalMetas);
        }
    });
    
    // Cargar metas (las barras se actualizarán después de cargar los registros)
    cargarMetas();
});

// ============================================
// FUNCIONES PARA METAS ANUALES
// ============================================

// Cargar metas guardadas o usar valores por defecto
function cargarMetas() {
    const metasGuardadas = localStorage.getItem('metasAnuales2026');
    if (metasGuardadas) {
        const metas = JSON.parse(metasGuardadas);
        document.getElementById('meta-peliculas').textContent = metas.peliculas || 0;
        document.getElementById('meta-series').textContent = metas.series || 0;
        document.getElementById('meta-deportes').textContent = metas.deportes || 0;
        document.getElementById('meta-espectaculos').textContent = metas.espectaculos || 0;
        document.getElementById('meta-youtube').textContent = metas.youtube || 0;
        document.getElementById('meta-total').textContent = metas.total || 0;
        
        // Cargar valores en los inputs del modal
        document.getElementById('input-meta-peliculas').value = metas.peliculas || 0;
        document.getElementById('input-meta-series').value = metas.series || 0;
        document.getElementById('input-meta-deportes').value = metas.deportes || 0;
        document.getElementById('input-meta-espectaculos').value = metas.espectaculos || 0;
        document.getElementById('input-meta-youtube').value = metas.youtube || 0;
        document.getElementById('input-meta-total').value = metas.total || 0;
    } else {
        // Valores por defecto
        const metasDefault = {
            peliculas: 50,
            series: 100,
            deportes: 30,
            espectaculos: 20,
            youtube: 40,
            total: 240
        };
        localStorage.setItem('metasAnuales2026', JSON.stringify(metasDefault));
        cargarMetas(); // Recargar
    }
}

// Actualizar el progreso de las metas
function actualizarProgresoMetas() {
    // Obtener conteos actuales
    const totalPeliculas = todosLosRegistros.filter(r => r.tipo === 'pelicula').length;
    const totalSeries = todosLosRegistros.filter(r => r.tipo === 'serie').length;
    const totalDeportes = todosLosRegistros.filter(r => r.tipo === 'deporte').length;
    const totalEspectaculos = todosLosRegistros.filter(r => r.tipo === 'espectaculo').length;
    const totalYoutube = todosLosRegistros.filter(r => r.tipo === 'youtube').length;
    const totalGeneral = todosLosRegistros.length;
    
    // Obtener metas
    const metasGuardadas = localStorage.getItem('metasAnuales2026');
    if (!metasGuardadas) return;
    const metas = JSON.parse(metasGuardadas);
    
    // Función para calcular porcentaje
    function calcularProgreso(actual, meta) {
        if (meta === 0) return 0;
        const porcentaje = (actual / meta) * 100;
        return Math.min(porcentaje, 100);
    }
    
    // Actualizar cada meta
    const metasConfig = [
        { id: 'peliculas', actual: totalPeliculas, meta: metas.peliculas },
        { id: 'series', actual: totalSeries, meta: metas.series },
        { id: 'deportes', actual: totalDeportes, meta: metas.deportes },
        { id: 'espectaculos', actual: totalEspectaculos, meta: metas.espectaculos },
        { id: 'youtube', actual: totalYoutube, meta: metas.youtube },
        { id: 'total', actual: totalGeneral, meta: metas.total }
    ];
    
    metasConfig.forEach(({ id, actual, meta }) => {
        const progreso = calcularProgreso(actual, meta);
        const barra = document.getElementById(`barra-${id}`);
        const progresoTexto = document.getElementById(`progreso-${id}`);
        
        if (barra) {
            barra.style.width = `${progreso}%`;
            if (progreso >= 100) {
                barra.classList.add('completada');
            } else {
                barra.classList.remove('completada');
            }
        }
        
        if (progresoTexto) {
            progresoTexto.textContent = `${Math.round(progreso)}%`;
        }
    });
}

// Abrir modal para editar metas
function abrirModalMetas() {
    // Cargar valores actuales en los inputs
    const metasGuardadas = localStorage.getItem('metasAnuales2026');
    if (metasGuardadas) {
        const metas = JSON.parse(metasGuardadas);
        document.getElementById('input-meta-peliculas').value = metas.peliculas || 0;
        document.getElementById('input-meta-series').value = metas.series || 0;
        document.getElementById('input-meta-deportes').value = metas.deportes || 0;
        document.getElementById('input-meta-espectaculos').value = metas.espectaculos || 0;
        document.getElementById('input-meta-youtube').value = metas.youtube || 0;
        // El total se calculará automáticamente
        calcularTotalMetas();
    } else {
        // Si no hay metas guardadas, poner valores por defecto en 0
        document.getElementById('input-meta-peliculas').value = 0;
        document.getElementById('input-meta-series').value = 0;
        document.getElementById('input-meta-deportes').value = 0;
        document.getElementById('input-meta-espectaculos').value = 0;
        document.getElementById('input-meta-youtube').value = 0;
        calcularTotalMetas();
    }
    
    document.getElementById('modal-metas').style.display = 'flex';
}

// Cerrar modal de metas
function cerrarModalMetas() {
    document.getElementById('modal-metas').style.display = 'none';
}

// Guardar metas
function guardarMetas() {
    const metas = {
        peliculas: parseInt(document.getElementById('input-meta-peliculas').value) || 0,
        series: parseInt(document.getElementById('input-meta-series').value) || 0,
        deportes: parseInt(document.getElementById('input-meta-deportes').value) || 0,
        espectaculos: parseInt(document.getElementById('input-meta-espectaculos').value) || 0,
        youtube: parseInt(document.getElementById('input-meta-youtube').value) || 0,
        total: parseInt(document.getElementById('input-meta-total').value) || 0  // Usar el total calculado
    };
    
    localStorage.setItem('metasAnuales2026', JSON.stringify(metas));
    cerrarModalMetas();
    
    // Actualizar la vista
    cargarMetas();
    actualizarProgresoMetas();
    
    mostrarModalConfirmacion('success', '¡Metas guardadas!', 'Tus objetivos anuales se han actualizado.');
}

// Calcular el total automáticamente sumando todos los campos
function calcularTotalMetas() {
    const peliculas = parseInt(document.getElementById('input-meta-peliculas').value) || 0;
    const series = parseInt(document.getElementById('input-meta-series').value) || 0;
    const deportes = parseInt(document.getElementById('input-meta-deportes').value) || 0;
    const espectaculos = parseInt(document.getElementById('input-meta-espectaculos').value) || 0;
    const youtube = parseInt(document.getElementById('input-meta-youtube').value) || 0;
    
    const total = peliculas + series + deportes + espectaculos + youtube;
    document.getElementById('input-meta-total').value = total;
}

// ============================================
// FUNCIONES DEL MODAL DE CONFIRMACIÓN
// ============================================

/**
 * Muestra el modal de confirmación
 * @param {string} tipo - 'success', 'error', 'warning', 'question'
 * @param {string} titulo - Título del modal
 * @param {string} mensaje - Mensaje a mostrar
 * @param {function} onConfirm - Función a ejecutar al confirmar (opcional)
 */
function mostrarModalConfirmacion(tipo, titulo, mensaje, onConfirm = null) {
    const modal = document.getElementById('modal-confirmacion');
    const icono = document.getElementById('confirmacion-icono');
    const tituloElement = document.getElementById('confirmacion-titulo');
    const mensajeElement = document.getElementById('confirmacion-mensaje');
    const boton = document.getElementById('confirmacion-boton');
    
    // Configurar icono según tipo
    let iconoHTML = '';
    let claseBoton = '';
    
    switch(tipo) {
        case 'success':
            iconoHTML = '<i class="fas fa-check-circle"></i>';
            claseBoton = '';
            break;
        case 'error':
            iconoHTML = '<i class="fas fa-times-circle"></i>';
            claseBoton = 'btn-peligro';
            break;
        case 'warning':
            iconoHTML = '<i class="fas fa-exclamation-circle"></i>';
            claseBoton = 'btn-advertencia';
            break;
        case 'question':
            iconoHTML = '<i class="fas fa-question-circle"></i>';
            claseBoton = '';
            break;
        default:
            iconoHTML = '<i class="fas fa-check-circle"></i>';
            claseBoton = '';
    }
    
    icono.innerHTML = iconoHTML;
    tituloElement.textContent = titulo;
    mensajeElement.textContent = mensaje;
    
    // Configurar botón
    boton.className = 'btn-confirmar ' + claseBoton;
    
    // Si hay función de confirmación, cambiar el botón
    if (onConfirm) {
        boton.innerHTML = '<i class="fas fa-check"></i> Confirmar';
        // Remover eventos anteriores clonando el botón
        const nuevoBoton = boton.cloneNode(true);
        boton.parentNode.replaceChild(nuevoBoton, boton);
        nuevoBoton.addEventListener('click', () => {
            cerrarModalConfirmacion();
            onConfirm();
        });
    } else {
        boton.innerHTML = '<i class="fas fa-check"></i> Aceptar';
        // Remover eventos anteriores clonando el botón
        const nuevoBoton = boton.cloneNode(true);
        boton.parentNode.replaceChild(nuevoBoton, boton);
        nuevoBoton.addEventListener('click', cerrarModalConfirmacion);
    }
    
    // Mostrar modal
    modal.style.display = 'flex';
    
    // Cerrar al hacer clic fuera del contenido
    modal.onclick = function(e) {
        if (e.target === modal) {
            cerrarModalConfirmacion();
        }
    };
}

/**
 * Cierra el modal de confirmación
 */
function cerrarModalConfirmacion() {
    document.getElementById('modal-confirmacion').style.display = 'none';
}

// Exponer funciones globalmente
window.mostrarModalConfirmacion = mostrarModalConfirmacion;
window.cerrarModalConfirmacion = cerrarModalConfirmacion;

// Exponer la función globalmente
window.toggleAccordion = toggleAccordion;

// Exponer funciones globalmente
window.abrirModalMetas = abrirModalMetas;
window.cerrarModalMetas = cerrarModalMetas;
window.guardarMetas = guardarMetas;

// Función global para eliminar registros
window.eliminarRegistro = function(id) {
    // Mostrar modal de confirmación
    mostrarModalConfirmacion(
        'question',
        '¿Eliminar registro?',
        'Esta acción no se puede deshacer. ¿Estás seguro?',
        function() {
            // Esta función se ejecuta si el usuario confirma
            eliminarRegistroConfirmado(id);
        }
    );
}

// Función que ejecuta la eliminación después de confirmar
async function eliminarRegistroConfirmado(id) {
    try {
        const response = await fetch(`${API_URL}/registros/${id}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            mostrarModalConfirmacion('success', '¡Eliminado!', 'El registro se eliminó correctamente.');
            await cargarTodosRegistros();
            cargarEstadisticas();
            renderizarCalendario();
        } else {
            const error = await response.json();
            mostrarModalConfirmacion('error', 'Error al eliminar', error.error || 'Error desconocido');
        }
    } catch (error) {
        console.error('Error:', error);
        mostrarModalConfirmacion('error', 'Error', 'No se pudo eliminar el registro');
    }
}