import { describe, expect, it } from 'vitest';
import { extraerCamposDeTexto } from './extractor.ts';
import { construirCambiosOcr, construirSugerenciasOcr } from './sugerencias.ts';

describe('sugerencias OCR para el editor', () => {
  it('marca por defecto solo los campos vacíos y protege datos manuales existentes', () => {
    const texto = [
      'Cat. No. MHNLS-4821',
      'Gaiadendron punctatum (Ruiz & Pav.) G. Don',
      'Estado Mérida, Páramo de Mucubají, 3550 msnm',
      'Col. J. Steyermark',
      '14 marzo 1952',
    ].join('\n');

    const res = extraerCamposDeTexto(texto, 'biologico', {
      archivoFuenteId: '11111111-1111-4111-8111-111111111111',
      confianzaOcr: 86,
    });

    // Simulamos que el número de catálogo ya fue escrito manualmente.
    const sugerencias = construirSugerenciasOcr(res, (ruta) =>
      ruta.join('.') === 'numeroCatalogo' ? 'MANUAL-001' : undefined,
    );

    const cat = sugerencias.find((s) => s.clave === 'numeroCatalogo');
    expect(cat).toBeDefined();
    expect(cat?.tieneDatoActual).toBe(true);
    expect(cat?.marcadaPorDefecto).toBe(false);
    expect(cat?.valorActualTexto).toBe('MANUAL-001');

    const especie = sugerencias.find((s) => s.clave === 'dwc.scientificName');
    expect(especie).toBeDefined();
    expect(especie?.tieneDatoActual).toBe(false);
    expect(especie?.marcadaPorDefecto).toBe(true);
  });

  it('construye cambios atómicos con metodo ocr_revisado y procedencia por campo', () => {
    const res = extraerCamposDeTexto(
      'Cat. 204\nArtibeus lituratus\n12 enero 1988\nEstado Aragua',
      'biologico',
      { archivoFuenteId: '22222222-2222-4222-8222-222222222222', confianzaOcr: 90 },
    );
    const sugerencias = construirSugerenciasOcr(res, () => undefined);
    const seleccionadas = new Set(sugerencias.filter((s) => s.marcadaPorDefecto).map((s) => s.clave));

    const cambios = construirCambiosOcr({
      textoEditado: res.textoCompleto,
      incluirTexto: true,
      sugerencias,
      seleccionadas,
      archivoFuenteId: '22222222-2222-4222-8222-222222222222',
    });

    expect(cambios.some(([r, v]) => r.join('.') === 'procedencia.transcripcion' && typeof v === 'string')).toBe(true);
    expect(cambios.some(([r, v]) => r.join('.') === 'procedencia.metodo' && v === 'ocr_revisado')).toBe(true);
    expect(
      cambios.some(
        ([r, v]) =>
          r.join('.') === 'procedencia.porCampo.dwc.scientificName' &&
          (v as { metodo?: string }).metodo === 'ocr_revisado',
      ),
    ).toBe(true);
  });
});
