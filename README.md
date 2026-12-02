# Plantas Medicinais, Química e IA — Material Didático Interventivo

Repositório de apoio ao artigo submetido à revista **Teoria e Prática da Educação** (UEM).

## O que há aqui

| Pasta | Conteúdo |
|---|---|
| [`materiais/avaliacao/`](materiais/avaliacao/) | Questionário diagnóstico e questionário avaliativo com rubrica (PDF) |
| [`materiais/experimentos/`](materiais/experimentos/) | Roteiro de aula prática com 14 espécies (8 didáticas + 6 regionais do RN/Nordeste) e plano de aula (PDF) |
| [`materiais/slides/`](materiais/slides/) | Slides da aula teórica dialogada (PPTX) |
| [`materiais/guia_professor.md`](materiais/guia_professor.md) | Guia de aplicação da sequência de 5 aulas |
| [`simulador/`](simulador/) | **Simulador 3D** com assistente de IA (morfologia, molécula, ação no organismo, história/cultura) |

## Simulador 3D

Acesse: **https://hellockston.github.io/plantas-medicinais-ia-quimica/simulador/**

- Escolha entre 14 plantas medicinais
- Visualize morfologia 3D, molécula do composto ativo, ação no organismo e história/cultura
- Consulte o assistente de IA (conteúdo pré-elaborado e revisado; sem chave de API)

### QR code

O QR code do simulador está em [`simulador/qr.png`](simulador/qr.png) e é inserido no artigo para acesso rápido pelos leitores.

## Como executar o simulador localmente

```bash
cd simulador
python -m http.server 8080
# abra http://localhost:8080
```

(Navegadores modernos exigem servidor local por causa do `fetch` do JSON.)

## Plantas incluídas

**Didáticas:** boldo, manjericão, erva-doce, goiabeira, camomila, cajueiro, erva-cidreira, hortelã-da-folha-grossa.

**Regionais (RN/Nordeste — Caatinga e quintais):** jurema, catingueira, cumaru, crajiru, catuaba, erva-de-são-joão.

Base etnobotânica: Roque, Rocha & Loiola (2010); Mosca & Loiola (2009); Silva & Freire; Sousa et al. (2020); Silveira et al. (2022).

## Licença e uso

Material educacional de acesso aberto. Experimentos exclusivamente para fins didáticos — **não ingerir extratos**. O assistente de IA fornece respostas revisadas e não substitui a consulta às fontes primárias citadas.
