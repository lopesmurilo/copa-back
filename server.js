require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// Supabase Connection
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.warn('AVISO: Credenciais do Supabase ausentes no .env');
}

const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false }
});

// ======================================
// ROUTES - PRODUTOS
// ======================================
app.get('/api/produtos', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('produtos1')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) throw error;
        res.status(200).json(data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ======================================
// ROUTES - CARRINHO
// ======================================
app.post('/api/carrinho', async (req, res) => {
    try {
        const { produto_id, usuario_id, quantidade = 1 } = req.body;

        if (!produto_id || !usuario_id) {
            return res.status(400).json({ error: 'produto_id e usuario_id são obrigatórios' });
        }

        const qtd = Math.max(Number(quantidade), 1);

        // Verifica se item já existe no carrinho do usuário
        const { data: itemExistente, error: selectError } = await supabase
            .from('carrinho')
            .select('*')
            .match({ produto_id, usuario_id })
            .maybeSingle();

        if (selectError) throw selectError;

        if (itemExistente) {
            const { data, error } = await supabase
                .from('carrinho')
                .update({ quantidade: Number(itemExistente.quantidade) + qtd })
                .eq('id', itemExistente.id)
                .select();

            if (error) throw error;
            return res.status(200).json({ success: true, item: data[0] });
        }

        // Insere novo item caso não exista
        const { data, error } = await supabase
            .from('carrinho')
            .insert([{ produto_id, usuario_id, quantidade: qtd }])
            .select();

        if (error) throw error;
        res.status(201).json({ success: true, item: data[0] });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/carrinho/:usuarioId', async (req, res) => {
    try {
        const { usuarioId } = req.params;
        const { data, error } = await supabase
            .from('carrinho')
            .select('*, produtos1(*)')
            .eq('usuario_id', usuarioId);

        if (error) throw error;
        res.status(200).json(data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.patch('/api/carrinho/:itemId/quantidade', async (req, res) => {
    try {
        const { itemId } = req.params;
        const { delta, quantidade } = req.body;

        const { data: item, error: itemError } = await supabase
            .from('carrinho')
            .select('*')
            .eq('id', itemId)
            .maybeSingle();

        if (itemError) throw itemError;
        if (!item) return res.status(404).json({ error: 'Item não encontrado' });

        const novaQuantidade = typeof quantidade === 'number' 
            ? quantidade 
            : Number(item.quantidade) + Number(delta ?? 1);

        if (novaQuantidade < 1) {
            await supabase.from('carrinho').delete().eq('id', itemId);
            return res.status(200).json({ success: true, action: 'removido', itemId });
        }

        const { data, error } = await supabase
            .from('carrinho')
            .update({ quantidade: novaQuantidade })
            .eq('id', itemId)
            .select();

        if (error) throw error;
        res.status(200).json({ success: true, item: data[0] });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ======================================
// SERVER INIT
// ======================================
const PORT = process.env.PORT || 3000;
if (process.env.NODE_ENV !== 'production') {
    app.listen(PORT, () => console.log(`🚀 Servidor rodando na porta ${PORT}`));
}

module.exports = app;