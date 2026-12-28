import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { Sparkles, Store, User } from 'lucide-react';
const API_URL = (import.meta.env.VITE_API_URL || 'https://membresias-production.up.railway.app').replace(/\/$/, '');
const COMERCIO_URL = import.meta.env.VITE_COMERCIO_URL || 'https://membresias-comercio.vercel.app';
const ADMIN_URL = import.meta.env.VITE_ADMIN_URL || 'https://membresias-admin.vercel.app';
const USUARIO_URL = import.meta.env.VITE_USUARIO_URL || 'https://membresias-pwa-omega.vercel.app';
export default function App() {
    const [modo, setModo] = useState('cliente');
    const [accion, setAccion] = useState('login');
    const [identificador, setIdentificador] = useState('');
    const [nombre, setNombre] = useState('');
    const [clave, setClave] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    async function handleSubmit(e) {
        e.preventDefault();
        setError(null);
        setLoading(true);
        try {
            if (modo === 'comercio') {
                const res = await fetch(`${API_URL}/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username: identificador.trim(), password: clave }),
                });
                const data = await res.json();
                if (!res.ok)
                    throw new Error(data.error || 'Credenciales inválidas');
                const ssoRes = await fetch(`${API_URL}/auth/sso/code`, {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${data.accessToken}` },
                });
                const ssoData = await ssoRes.json();
                if (!ssoRes.ok)
                    throw new Error('No se pudo iniciar la redirección segura');
                const target = data.usuario?.rol === 'superadmin' ? ADMIN_URL : COMERCIO_URL;
                window.location.href = `${target}/?code=${encodeURIComponent(ssoData.code)}`;
            }
            else {
                if (accion === 'registro') {
                    const res = await fetch(`${API_URL}/public/clientes/registro`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            nombre: nombre.trim(),
                            telefono: identificador.trim(),
                            pin: clave.trim(),
                        }),
                    });
                    const data = await res.json();
                    if (!res.ok)
                        throw new Error(data.error || 'No se pudo crear la cuenta');
                    window.location.href = USUARIO_URL;
                }
                else {
                    window.location.href = USUARIO_URL;
                }
            }
        }
        catch (err) {
            setError(err instanceof Error ? err.message : 'Error al procesar');
        }
        finally {
            setLoading(false);
        }
    }
    return (_jsxs("div", { children: [_jsx("header", { className: "club-header", children: _jsxs("div", { className: "club-container club-nav", children: [_jsxs("a", { href: "#inicio", className: "club-brand", children: [_jsx("span", { className: "club-brand-badge", children: _jsx(Sparkles, { size: 18 }) }), _jsx("span", { children: "EL CLUB" })] }), _jsx("a", { href: "#acceso-central", className: "btn btn-outline", children: "Ingresar" })] }) }), _jsxs("main", { className: "club-container", children: [_jsxs("section", { id: "inicio", className: "hero", children: [_jsxs("div", { className: "hero-copy", children: [_jsx("h1", { children: "Tu tarjeta de sellos, en el celular" }), _jsx("p", { children: "Acumula sellos en tus comercios favoritos y canjea premios sin descargar nada." })] }), _jsxs("div", { id: "acceso-central", className: "form-card", children: [_jsxs("div", { className: "tabs", role: "tablist", "aria-label": "Tipo de cuenta", children: [_jsxs("button", { type: "button", role: "tab", "aria-selected": modo === 'cliente', className: `tab-btn ${modo === 'cliente' ? 'active' : ''}`, onClick: () => {
                                                    setModo('cliente');
                                                    setError(null);
                                                }, children: [_jsx(User, { size: 16 }), " Cliente"] }), _jsxs("button", { type: "button", role: "tab", "aria-selected": modo === 'comercio', className: `tab-btn ${modo === 'comercio' ? 'active' : ''}`, onClick: () => {
                                                    setModo('comercio');
                                                    setAccion('login');
                                                    setError(null);
                                                }, children: [_jsx(Store, { size: 16 }), " Comercio"] })] }), _jsxs("form", { onSubmit: (e) => void handleSubmit(e), style: { display: 'grid', gap: 12 }, children: [modo === 'cliente' && accion === 'registro' && (_jsxs("div", { className: "field", children: [_jsx("label", { htmlFor: "portal-nombre", children: "Tu nombre" }), _jsx("input", { id: "portal-nombre", className: "input", value: nombre, onChange: (e) => setNombre(e.target.value), required: true })] })), _jsxs("div", { className: "field", children: [_jsx("label", { htmlFor: "portal-identificador", children: modo === 'cliente' ? 'Teléfono' : 'Usuario' }), _jsx("input", { id: "portal-identificador", className: "input", value: identificador, onChange: (e) => setIdentificador(e.target.value), placeholder: modo === 'cliente' ? 'Ej: 0981123456' : 'Tu usuario', required: true })] }), _jsxs("div", { className: "field", children: [_jsx("label", { htmlFor: "portal-clave", children: modo === 'cliente' ? 'PIN (4 a 6 dígitos)' : 'Contraseña' }), _jsx("input", { id: "portal-clave", type: "password", className: "input", value: clave, onChange: (e) => setClave(e.target.value), required: true })] }), error && (_jsx("div", { role: "alert", style: {
                                                    background: '#fee2e2',
                                                    color: '#991b1b',
                                                    padding: '10px 12px',
                                                    borderRadius: 10,
                                                    fontSize: '0.88rem',
                                                }, children: error })), _jsx("button", { type: "submit", className: "btn btn-primary", disabled: loading, children: loading
                                                    ? 'Procesando...'
                                                    : accion === 'registro' && modo === 'cliente'
                                                        ? 'Crear mi cuenta'
                                                        : 'Ingresar' }), modo === 'cliente' && (_jsx("button", { type: "button", className: "btn btn-ghost", onClick: () => setAccion(accion === 'login' ? 'registro' : 'login'), children: accion === 'login' ? '¿No tienes cuenta? Regístrate' : 'Ya tengo cuenta' }))] })] })] }), _jsxs("section", { id: "como-funciona", className: "section", children: [_jsx("h2", { className: "section-title", children: "C\u00F3mo funciona" }), _jsxs("div", { className: "steps-list", children: [_jsxs("div", { className: "step-item", children: [_jsx("span", { className: "step-number", children: "1" }), _jsxs("div", { children: [_jsx("h3", { children: "Te registras" }), _jsx("p", { children: "Creas tu cuenta con tu n\u00FAmero de tel\u00E9fono y un PIN en segundos." })] })] }), _jsxs("div", { className: "step-item", children: [_jsx("span", { className: "step-number", children: "2" }), _jsxs("div", { children: [_jsx("h3", { children: "Muestras tu QR" }), _jsx("p", { children: "En cada compra muestras tu c\u00F3digo en caja para sumar un sello." })] })] }), _jsxs("div", { className: "step-item", children: [_jsx("span", { className: "step-number", children: "3" }), _jsxs("div", { children: [_jsx("h3", { children: "Ganas tu premio" }), _jsx("p", { children: "Al completar tu tarjeta, canjeas tu recompensa directo en el local." })] })] })] })] }), _jsxs("section", { id: "faq", className: "section", children: [_jsx("h2", { className: "section-title", children: "Preguntas frecuentes" }), _jsxs("div", { className: "faq-list", children: [_jsxs("details", { className: "faq-item", children: [_jsx("summary", { children: "\u00BFTengo que descargar alguna aplicaci\u00F3n?" }), _jsx("p", { children: "No. Todo funciona desde el navegador de tu celular." })] }), _jsxs("details", { className: "faq-item", children: [_jsx("summary", { children: "\u00BFTiene costo para los clientes?" }), _jsx("p", { children: "No. Registrarse y juntar sellos es totalmente gratis." })] }), _jsxs("details", { className: "faq-item", children: [_jsx("summary", { children: "\u00BFQu\u00E9 pasa si olvido mi PIN?" }), _jsx("p", { children: "Puedes pedir ayuda en el comercio donde te registraste para restablecerlo." })] })] })] })] }), _jsx("footer", { className: "footer", children: _jsxs("div", { className: "club-container footer-inner", children: [_jsxs("span", { children: ["\u00A9 ", new Date().getFullYear(), " EL CLUB. Todos los derechos reservados."] }), _jsx("div", { className: "footer-links", children: _jsx("a", { href: ADMIN_URL, className: "footer-admin-link", children: "Administraci\u00F3n" }) })] }) })] }));
}
