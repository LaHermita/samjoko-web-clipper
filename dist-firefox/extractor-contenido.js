chrome.runtime.onMessage.addListener(function(mensaje, remitente, responder) {
  if (mensaje.accion === 'extraerMarkdown') {
    var resultado = SamjokoExtraccion.extraer(document, {
      incluirEnlaces: mensaje.incluirEnlaces === true
    });
    responder({
      markdown: resultado.markdown,
      bloques: resultado.bloques,
      metadata: resultado.metadata,
      enlaces: resultado.enlaces
    });
  }
});
