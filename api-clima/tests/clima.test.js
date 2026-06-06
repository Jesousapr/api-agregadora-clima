const request = require('supertest');
const app = require('../src/app');
describe('Testes do Endpoint de Clima', () => {
    it('Deve retornar HTTP 200 para uma cidade válida', async () => {
        const response = await request(app).get('/api/v1/clima/Fortaleza');
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('clima');
    });
    it('Deve retornar HTTP 404 quando a cidade não existir', async () => {
        const response = await request(app).get('/api/v1/clima/CidadeInexistenteX');
        expect(response.status).toBe(404);
    });
});
