(function() {
  if (typeof SamjokoExtraccion === 'undefined') return;

  var ns = SamjokoExtraccion;

  // Comparación por URL, no por contentDocument: mientras la página del iframe
  // no empieza a navegar, contentDocument es about:blank (mismo origen que la
  // página padre) y un iframe cross-origin parecería same-origin (5.13).
  function esMismoOrigen(iframe) {
    try {
      if (!iframe.contentDocument) return false;
      var src = iframe.getAttribute('src') || '';
      if (!src || src.charAt(0) === '#' || src.indexOf('about:') === 0) return true;
      var urlSrc = new URL(src, document.baseURI);
      var urlPropia = new URL(window.location.href);
      return urlSrc.origin === urlPropia.origin;
    } catch (e) {
      return false;
    }
  }

  // 5.13 — Embeds cross-origin (YouTube, X/Twitter, Gist…): placeholder
  // semántico en lugar de descartar el iframe. Los iframes de tracking o
  // publicidad se omiten.
  var PATRONES_IFRAME_EVITAR = /doubleclick|googlesyndication|google-analytics|googletagmanager|scorecardresearch|facebook\.com\/tr(\/|\?|$)|adservice|\/collect\/|piwik\.php/i;

  function extraerEmbed(iframe) {
    var src = (iframe.getAttribute('src') || '').trim();
    if (!/^https?:\/\//i.test(src)) return null;
    if (PATRONES_IFRAME_EVITAR.test(src)) return null;
    var md = '> [!embed] ' + ns.limpiarUrl(src);
    return { md: md, tipo: 'other', saltarVacio: true, datos: { contenido: md, src: src } };
  }

  function tieneContenidoUtil(documento) {
    if (!documento || !documento.body) return false;
    var texto = documento.body.textContent.trim();
    if (!texto) return false;
    var hijos = documento.body.children;
    return hijos.length > 0;
  }

  function extraerTextoPlano(documento) {
    var cuerpo = documento.body;
    if (!cuerpo) return '';
    var parrafos = [];
    var elementos = cuerpo.querySelectorAll('h1, h2, h3, h4, h5, h6, p, div, li, td, th, blockquote, pre, figcaption, dt, dd');
    for (var i = 0; i < elementos.length; i++) {
      var texto = ns.colapsarEspacios(elementos[i].textContent);
      if (texto && !/^[.,;:!¡¿?()\[\]{}'"«»\-–—·•…\s]+$/.test(texto)) {
        parrafos.push(texto);
      }
    }
    return parrafos.join('\n\n');
  }

  function extraerContenidoDocumento(doc, urlOrigen, opciones) {
    opciones = opciones || {};
    var extraido = ns.extraer(doc, {
      urlOrigen: urlOrigen || (doc.URL || ''),
      incluirEnlaces: opciones.incluirEnlaces === true
    });
    if (extraido && extraido.bloques && extraido.bloques.length > 0) {
      var tieneContenidoReal = false;
      for (var b = 0; b < extraido.bloques.length; b++) {
        if (extraido.bloques[b].tipo !== 'links') {
          tieneContenidoReal = true;
          break;
        }
      }
      if (tieneContenidoReal) return extraido;
    }
    var textoPlano = extraerTextoPlano(doc);
    if (textoPlano.trim()) {
      var bloques = [{
        tipo: 'text',
        texto: textoPlano,
        contenido: textoPlano
      }];
      return ns.ensamblarMarkdown(bloques, ns.extraerMetadatos(doc, urlOrigen), [], opciones);
    }
    return null;
  }

  function extraerIframesRecursivo(documento, urlOrigen, profundidad, maxProfundidad, visitados, opciones) {
    if (profundidad > maxProfundidad) return [];
    if (!documento) return [];

    var iframes = Array.from(documento.querySelectorAll('iframe'));
    var resultados = [];

    for (var i = 0; i < iframes.length; i++) {
      var iframe = iframes[i];

      if (!esMismoOrigen(iframe)) continue;

      var docIframe = iframe.contentDocument;
      if (!docIframe) continue;

      var idIframe = docIframe.URL || iframe.src || iframe.id || '';
      if (visitados[idIframe]) continue;
      visitados[idIframe] = true;

      if (!tieneContenidoUtil(docIframe)) continue;

      try {
        var extraido = extraerContenidoDocumento(docIframe, urlOrigen, opciones);

        if (extraido) {
          resultados.push(extraido);
        }

        var subResultados = extraerIframesRecursivo(
          docIframe, urlOrigen, profundidad + 1, maxProfundidad, visitados, opciones
        );
        for (var s = 0; s < subResultados.length; s++) {
          resultados.push(subResultados[s]);
        }
      } catch (e) {}
    }

    return resultados;
  }

  ns.registrarExtractor({
    nombre: 'iframes',
    etiquetas: ['iframe'],
    convertir: function(elemento) {
      if (!esMismoOrigen(elemento)) return extraerEmbed(elemento);

      var docIframe = elemento.contentDocument;
      if (!docIframe) return null;
      if (!tieneContenidoUtil(docIframe)) return null;

      var visitados = {};
      var idIframe = docIframe.URL || elemento.src || elemento.id || '';
      visitados[idIframe] = true;

      try {
        var extraido = extraerContenidoDocumento(docIframe, document.URL || '', {
          incluirEnlaces: ns.opcionesExtraccion && ns.opcionesExtraccion.incluirEnlaces === true
        });

        if (!extraido) return null;

        var bloquesIframe = [];
        var textoIframe = '';

        for (var i = 0; i < extraido.bloques.length; i++) {
          var b = extraido.bloques[i];
          if (b.tipo !== 'links' && b.incluido !== false) {
            bloquesIframe.push(b);
            textoIframe += b.texto + '\n\n';
          }
        }

        if (!textoIframe.trim()) return null;

        var subResultados = extraerIframesRecursivo(
          docIframe, document.URL || '', 1, 3, visitados, {
            incluirEnlaces: ns.opcionesExtraccion && ns.opcionesExtraccion.incluirEnlaces === true
          }
        );

        if (subResultados.length > 0) {
          var todosResultados = [extraido].concat(subResultados);
          var fusionado = ns.fusionarResultados(todosResultados);
          if (fusionado) {
            bloquesIframe = [];
            textoIframe = '';
            for (var f = 0; f < fusionado.bloques.length; f++) {
              var fb = fusionado.bloques[f];
              if (fb.tipo !== 'links' && fb.incluido !== false) {
                bloquesIframe.push(fb);
                textoIframe += fb.texto + '\n\n';
              }
            }
          }
        }

        textoIframe = textoIframe.trim();

        var src = elemento.getAttribute('src') || '';
        var tituloIframe = elemento.getAttribute('title') || '';
        var srcSanitizada = src.replace(/[\\`*_{}[\]()#+\-.!|<>]/g, '');
        var tituloSanitizado = tituloIframe.replace(/[\\`*_{}[\]()#+\-.!|<>]/g, '');
        var encabezado = tituloSanitizado
          ? '### «' + tituloSanitizado + '» (iframe)\n\n'
          : '### (Contenido de iframe' + (srcSanitizada ? ': ' + srcSanitizada : '') + ')\n\n';

        return {
          md: encabezado + textoIframe,
          tipo: 'text',
          saltarVacio: true,
          datos: {
            contenido: textoIframe,
            fuenteIframe: src,
            tituloIframe: tituloIframe
          }
        };
      } catch (e) {
        return null;
      }
    }
  });
})();
