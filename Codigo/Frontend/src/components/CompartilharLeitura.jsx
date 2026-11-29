
import { useMemo, useRef, useState } from "react";
import { toPng } from "html-to-image";
import "./CompartilharLeitura.css";

const API_BASE_URL = (
    import.meta.env.VITE_API_URL
).replace(/\/$/, "");

function dataHoje() {
    const agora = new Date();

    const ano = agora.getFullYear();
    const mes = String(agora.getMonth() + 1).padStart(2, "0");
    const dia = String(agora.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}

function formatarData(data) {
    if (!data) return "";

    const [ano, mes, dia] = data.split("-");
    return `${dia}/${mes}/${ano}`;
}

export default function CompartilharLeitura({
    metricas = [],
    livros = [],
    usuario
}) {
    const [aberto, setAberto] = useState(false);
    const [gerando, setGerando] = useState(false);
    const imagemRef = useRef(null);

    const metricasHoje = useMemo(() => {
        const hoje = dataHoje();

        return metricas.filter(
            metrica => metrica.dataLeitura?.substring(0, 10) === hoje
        );
    }, [metricas]);

    const totalPaginas = metricasHoje.reduce(
        (total, metrica) => total + Number(metrica.paginasLidas || 0),
        0
    );

    const totalMinutos = metricasHoje.reduce(
        (total, metrica) => total + Number(metrica.tempoLeituraMinutos || 0),
        0
    );

    const horas = Math.floor(totalMinutos / 60);
    const minutos = totalMinutos % 60;

    const livrosDoDia = useMemo(() => {
        const ids = [...new Set(
            metricasHoje.map(metrica => metrica.livroId)
        )];

        return ids.map(id => {
            return livros.find(livro => livro.id === id);
        }).filter(Boolean);
    }, [metricasHoje, livros]);

    async function aguardarImagens() {
        if (!imagemRef.current) return;

        const imagens = [
            ...imagemRef.current.querySelectorAll("img")
        ];

        await Promise.all(
            imagens.map(img => {
                if (img.complete) return Promise.resolve();

                return new Promise(resolve => {
                    img.onload = resolve;
                    img.onerror = resolve;
                });
            })
        );
    }

    async function criarImagem() {
        if (!imagemRef.current) return null;

        await aguardarImagens();

        return await toPng(imagemRef.current, {
            cacheBust: true,
            pixelRatio: 2,
            backgroundColor: "#29251F",
            skipFonts: true
        });
    }

    function baixarArquivo(imagem) {
        const link = document.createElement("a");

        link.download = `bookshelf-leitura-${dataHoje()}.png`;
        link.href = imagem;

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    async function gerarImagem() {
        try {
            setGerando(true);

            const imagem = await criarImagem();

            if (imagem) {
                baixarArquivo(imagem);
            }

        } catch (erro) {
            console.error("Erro ao gerar imagem:", erro);
            alert("Não foi possível gerar a imagem. Tente novamente.");
        } finally {
            setGerando(false);
        }
    }

    async function compartilharImagem() {
        try {
            setGerando(true);

            const imagem = await criarImagem();

            if (!imagem) return;

            const resposta = await fetch(imagem);
            const blob = await resposta.blob();

            const arquivo = new File(
                [blob],
                `bookshelf-leitura-${dataHoje()}.png`,
                { type: "image/png" }
            );

            if (
                navigator.share &&
                navigator.canShare &&
                navigator.canShare({ files: [arquivo] })
            ) {
                await navigator.share({
                    files: [arquivo],
                    title: "Minha leitura de hoje",
                    text: "Confira minha leitura de hoje no Bookshelf!"
                });
            } else {
                // Se o navegador não permitir compartilhar,
                // oferece o download da imagem.
                baixarArquivo(imagem);
            }

        } catch (erro) {
            if (erro.name !== "AbortError") {
                console.error("Erro ao compartilhar:", erro);
                alert("Não foi possível compartilhar a imagem.");
            }
        } finally {
            setGerando(false);
        }
    }

    return (
        <>
            <button
                type="button"
                className="botao-compartilhar"
                onClick={() => setAberto(true)}
            >
                Compartilhar leitura
            </button>

            {aberto && (
                <div
                    className="compartilhar-overlay"
                    onClick={() => setAberto(false)}
                >
                    <div
                        className="compartilhar-modal"
                        onClick={e => e.stopPropagation()}
                    >
                        <button
                            className="compartilhar-fechar"
                            onClick={() => setAberto(false)}
                        >
                            ×
                        </button>

                        <h2>Compartilhe sua leitura!</h2>

                        <div className="imagem-preview">
                            <div
                                className="imagem-leitura"
                                ref={imagemRef}
                            >
                                <header className="imagem-header">
                                    <h2>bookshelf.</h2>
                                    <span>Minha jornada literária</span>
                                </header>

                                <div className="imagem-titulo">
                                    <span>MEU DIA DE LEITURA</span>
                                    <h1>Mais um dia, mais uma história.</h1>
                                    <p>{formatarData(dataHoje())}</p>
                                </div>

                                <section className="imagem-livros">
                                    <span className="imagem-label">
                                        LIVROS DO DIA
                                    </span>

                                    {livrosDoDia.length > 0 ? (
                                        livrosDoDia.map(livro => (
                                            <div className="imagem-livro" key={livro.id}>
                                                <div className="imagem-livro-info">
                                                    <strong>
                                                        {livro.volumeInfo?.title ||
                                                            livro.title ||
                                                            livro.nome}
                                                    </strong>

                                                    <span>
                                                        {livro.volumeInfo?.authors?.join(", ") ||
                                                            livro.authors?.join(", ") ||
                                                            livro.autor ||
                                                            "Autor desconhecido"}
                                                    </span>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <p>Nenhum livro registrado hoje.</p>
                                    )}
                                </section>

                                <section className="imagem-estatisticas">
                                    <div>
                                        <span>TEMPO DE LEITURA</span>
                                        <strong>
                                            {horas > 0 ? `${horas}h ` : ""}
                                            {minutos}min
                                        </strong>
                                    </div>

                                    <div>
                                        <span>PÁGINAS LIDAS</span>
                                        <strong>{totalPaginas}</strong>
                                    </div>
                                </section>

                                <section className="imagem-streak">
                                    <div>
                                        <span>STREAK ATUAL</span>
                                        <strong>
                                            🔥 {usuario?.sequencia || 0} dias
                                        </strong>
                                    </div>

                                    <div>
                                        <span>MAIOR STREAK</span>
                                        <strong>
                                            🏆 {usuario?.maiorSequencia || 0} dias
                                        </strong>
                                    </div>
                                </section>

                                <footer className="imagem-footer">
                                    <span>BOOKSHELF</span>
                                    <span>Uma página de cada vez.</span>
                                </footer>
                            </div>
                        </div>

                        <div className="compartilhar-botoes">
                            <button
                                onClick={gerarImagem}
                                disabled={gerando || metricasHoje.length === 0}
                            >
                                {gerando ? "Gerando..." : "Baixar imagem"}
                            </button>

                            <button
                                onClick={compartilharImagem}
                                disabled={gerando || metricasHoje.length === 0}
                            >
                                Compartilhar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
