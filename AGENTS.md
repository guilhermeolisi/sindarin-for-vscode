# Instrucoes nativas do Codex

Fonte de sincronizacao: `sindarin-for-vscode/CLAUDE.md`. Nao altere os originais Claude ao manter este porte.
Leia tambem os AGENTS.md ancestrais e o [AGENTS.md do workspace](../AGENTS.md), mesmo se a sessao iniciou neste repositorio Git filho.

Estas instrucoes sao completas para o Codex. Nao e necessario abrir o CLAUDE.md
original para segui-las. As adaptacoes abaixo prevalecem sobre mecanismos do Claude
descritos no conteudo sincronizado: ferramentas, modelos, cache, limites de contexto,
permissoes, plugins, metricas e hooks precisam de suporte verificado no cliente Codex.
Herde o modelo da sessao, sem aplicar aliases ou guardas Anthropic. Use apply_patch
para editar, rg para buscar e PowerShell para comandos. Leia regras paths explicitamente.
O progresso de prompts usa prompts/em-execucao/E###/ e sua trava comum, conforme
prompts/em-execucao/README.md. Adquira a tarefa com execucao-prompt.ps1 antes de editar.
Autorizacoes, aprovacoes e controle de sessao ficam em .codex/state/, separados do Claude.
Use o id real CODEX_THREAD_ID e -Sessao
quando aceito; nunca reutilize marcadores de autorizacao ou revisao de outra sessao.
Para subagentes, use colaboracao nativa e contexto independente na revisao.
Hooks locais so executam em clientes locais apos revisao e confianca do usuario.
Em sessao orquestrada, cumpra as verificacoes explicitamente. A ausencia de hooks
nao dispensa autorizacao de linguagem, testes, revisao, rede ou horario de push.
Nao presuma LSP ou plugins disponiveis; confira ferramentas, XAML e linker.xml.
Comandos que iniciam claude ou dependem dele sao especificos do cliente Claude;
nao os execute como inicializacao do Codex.
O conteudo sincronizado abaixo preserva as regras de negocio e autorizacao.
Se a injecao destas instrucoes nao terminar no comentario CODEX-INSTRUCTIONS-END,
leia este AGENTS.md completo pelo sistema de arquivos antes de trabalhar. Uma sessao
ja aberta ou orquestrada pode manter um limite menor que o configurado no projeto.

## Instrucoes sincronizadas

# sindarin-for-vscode: extensao do VS Code para o Sindarin

Extensao `sindarincorp.sindarin-lang` do Marketplace: realce de sintaxe dos arquivos `.sin` e quatro
comandos que rodam a CLI do Sindarin sobre o arquivo aberto. TypeScript, esbuild, sem .NET: nao ha
`.csproj`, o LSP de C# nao a enxerga e o `dotnet` nao a compila. Regras compartilhadas do workspace
(estilo, git, sempre/nunca) em `../AGENTS.md`.

## Estrutura

- `src/extension.ts`: o codigo inteiro. Localiza o executavel (`sindarin.executablePath`, depois o
  PATH, depois `C:\Sindarin` ou `~/Sindarin`), registra os comandos e dispara a CLI.
- `src/test/extension.test.ts`: teste de integracao, roda dentro de um VS Code baixado pelo
  `@vscode/test-cli`.
- `package.json`: o manifesto da extensao (comandos, atalhos, icones, linguagem, gramatica).
- `grammar/`: SUBMODULO do `sindarin-grammar` (o repositorio irmao `../sindarin-grammar`). NUNCA edite
  nada ali: a gramatica muda so no `sindarin-grammar`, e aqui so o ponteiro avanca. Quem avanca e o script do
  workspace, `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .codex/ferramentas/sincronizar-gramatica.ps1`
  (com `-SoPonteiros` quando a gramatica ja esta publicada), que roda o `npm test` antes do commit; `-Check` diz se o
  ponteiro esta em dia. Nao avance a mao.
- `resources/`: icones e imagens que VAO no pacote. `Images/`: as fontes dos icones (CorelDRAW `.cdr`
  e os SVG de trabalho), fora do pacote pelo `.vscodeignore`.

## Contrato com o motor

A extensao so conhece o Sindarin pela linha de comando (`buildArgs` em `src/extension.ts`):

| Comando | Argumentos |
|---|---|
| Interpret, Walk | `<arquivo> --interpret` / `--walk`, mais `--all --code` |
| Update | `--update --code` |
| Manual | `--manual` |

Flag renomeada ou removida no `Sindarin` quebra a extensao sem erro de compilacao em lugar nenhum:
quem muda a CLI confere esta tabela.

## Comandos

Da raiz do workspace, sem `cd`:

- Dependencias (uma vez, e quando o `package-lock.json` mudar): `npm --prefix sindarin-for-vscode ci`
- Verificacao completa: `npm --prefix sindarin-for-vscode test`. O `pretest` ja roda `tsc`, o ESLint e o
  bundle; depois o `vscode-test` abre um VS Code de teste (baixado em `.vscode-test/` na primeira vez).
- So tipos ou so lint: `npm --prefix sindarin-for-vscode run check-types` e `run lint`.
- Pacote local: `npm --prefix sindarin-for-vscode run package-vsix`.

O portao `.codex/hooks/testes-afetados.ps1` imprime esses comandos no bloco `FORA DO .NET` quando o
diff toca este repositorio.

Se `check-types` ou `lint` falharem por faltar a pasta `bin/` em `node_modules` (ja aconteceu), rode
`npm ci` de novo antes de procurar erro no codigo.

## Publicacao

O workflow `.github/workflows/publish.yml` publica no Marketplace quando recebe uma tag `v*` (ou pelo
"Run workflow"), e exige que a tag seja igual ao `version` do `package.json`. O push do `master` nao
publica nada. NUNCA crie ou envie tag `v*`, nem rode `publish:vsce`, sem pedido expresso do usuario:
publicar e irreversivel. Os comandos, para o usuario rodar, estao na secao 12 do `SKILLS-E-SCRIPTS.md` da raiz do
workspace; ate hoje todas as publicacoes foram pelo "Run workflow" (`gh workflow run publish.yml`), sem tag.

O workflow nao roda os testes (18/12/2026). Antes de publicar, a rodada `extensao` tem de estar verde no PCG, no
commit que vai sair: `oficina.py ferramenta suite-remota pedir --projeto valinor --rodada extensao`.

## Icones dos comandos

`resources/command*16pxmono.{svg,png}`: 16x16, monocromaticos, cor `#BDBFC1`. A composicao e o "anel de
difracao" (tres paths longos, os mesmos do `commandWalk16pxmono.svg`) com um glifo central proprio. O
glifo vem das geometrias `StreamGeometry x:Key="icon_*"` do Nimloth, em
`../Nimloth/src/Avalonia UI/Styles/BaseDictionary.axaml` (sintaxe de path do SVG; `F0` e evenodd, `F1` e
nonzero), e costuma caber com `transform="translate(3.2,3.4) scale(0.4)"`. O `package.json` aponta para
o `.png`, gerado do SVG (com `sharp`: `density: 288`, depois `resize(16)`).

<!-- CODEX-INSTRUCTIONS-END -->
