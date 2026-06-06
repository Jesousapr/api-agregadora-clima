const express = require('express');
const cors = require('cors');
const axios = require('axios');
const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/v1/health', (req, res) => {
    return res.status(200).json({ status: "healthy", versao: "1.0.0", timestamp: new Date().toISOString() });
});

app.get('/api/v1/clima/:nome_cidade', async (req, res) => {
    const { nome_cidade } = req.params;
    if (!nome_cidade || nome_cidade.trim().length < 2) {
        return res.status(400).json({ erro: true, codigo: "NOME_INVALIDO", mensagem: "O nome da cidade deve conter pelo menos 2 caracteres", nome_informado: nome_cidade });
    }
    try {
        let buscaCidade;
        try {
            buscaCidade = await axios.get(`https://brasilapi.com.br/api/cptec/v1/cidade/${encodeURIComponent(nome_cidade)}`);
        } catch (error) {
            return res.status(503).json({ erro: true, codigo: "SERVICO_EXTERNO_INDISPONIVEL", mensagem: "Não foi possível obter dados do serviço externo.", servico: "Brasil API (CPTEC)" });
        }
        const cidadesEncontradas = buscaCidade.data;
        if (!cidadesEncontradas || cidadesEncontradas.length === 0) {
            return res.status(404).json({ erro: true, codigo: "CIDADE_NAO_ENCONTRADA", mensagem: "Nenhuma cidade encontrada com o nome informado", nome_informado: nome_cidade });
        }
        const cidadeDados = cidadesEncontradas[0]; 
        let climaResponse;
        try {
            climaResponse = await axios.get(`https://api.open-meteo.com/v1/forecast?latitude=${cidadeDados.latitude}&longitude=${cidadeDados.longitude}&daily=temperature_2m_max,temperature_2m_min&current_weather=true&timezone=America/Sao_Paulo`);
        } catch (error) {
            return res.status(503).json({ erro: true, codigo: "SERVICO_EXTERNO_INDISPONIVEL", mensagem: "Não foi possível obter dados do serviço externo.", servico: "Open-Meteo" });
        }
        const weatherCode = climaResponse.data.current_weather.weathercode;
        let condicao = "Céu Limpo";
        if (weatherCode > 0 && weatherCode <= 3) condicao = "Parcialmente Nublado";
        if (weatherCode > 3) condicao = "Chuva ou Instável";

        return res.status(200).json({
            nome: cidadeDados.nome,
            estado: cidadeDados.uf,
            clima: {
                temperatura_min: climaResponse.data.daily.temperature_2m_min[0],
                temperatura_max: climaResponse.data.daily.temperature_2m_max[0],
                condicao: condicao,
                unidades: { temperatura: "°C" }
            },
            consultado_em: new Date().toISOString()
        });
    } catch (err) {
        return res.status(500).json({ erro: true, mensagem: "Erro interno no servidor" });
    }
});

app.get('/api/v1/cidades/:sigla_uf', async (req, res) => {
    const { sigla_uf } = req.params;
    const limite = parseInt(req.query.limite) || 10;
    if (!sigla_uf || sigla_uf.length !== 2) {
        return res.status(400).json({ erro: true, codigo: "SIGLA_UF_INVALIDA", mensagem: "A sigla do estado deve conter exatamente 2 letras", sigla_uf_informada: sigla_uf });
    }
    const ufUpper = sigla_uf.toUpperCase();
    try {
        const response = await axios.get(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${ufUpper}/municipios`);
        const listaCidades = response.data;
        if (!listaCidades || listaCidades.length === 0) {
            return res.status(404).json({ erro: true, codigo: "UF_NAO_ENCONTRADA", mensagem: "Estado com a sigla informada não foi encontrado", sigla_uf_informada: sigla_uf });
        }
        const cidadesFormatadas = listaCidades.slice(0, Math.min(limite, 100)).map(cidade => ({ nome: cidade.nome }));
        return res.status(200).json({ uf: ufUpper, quantidade_retornada: cidadesFormatadas.length, cidades: cidadesFormatadas, consultado_em: new Date().toISOString() });
    } catch (error) {
        return res.status(503).json({ erro: true, codigo: "SERVICO_EXTERNO_INDISPONIVEL", mensagem: "Erro ao conectar com o serviço do IBGE", sigla_uf_informada: sigla_uf });
    }
});
module.exports = app;
