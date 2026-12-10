
import React, { useEffect, useLayoutEffect, useState, useRef } from 'react';
// @ts-ignore
import { HashRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { JourneyProvider, useJourneys } from './contexts/JourneyContext';
import { supabase } from './lib/supabaseClient';
import { fillNameFromGoogle, takeGoogleMode } from './lib/googleAuth';
import { useToast } from './hooks/useToast';

import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';
import MainLayout from './components/layout/MainLayout';
import DevDashboardPage from './pages/DevDashboardPage';
import SubscriptionPage from './pages/SubscriptionPage';

import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import SignUpPage from './pages/SignUpPage';
import JourneysPage from './pages/JourneysPage';
import JourneyFormPage from './pages/JourneyFormPage';
import SettingsPage from './pages/SettingsPage';
import ReportsPage from './pages/ReportsPage';
import OnboardingPage from './pages/OnboardingPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import UpdatePasswordPage from './pages/UpdatePasswordPage';
import CalendarPage from './pages/CalendarPage';
import EarningsPage from './pages/EarningsPage';
import NotFoundPage from './pages/NotFoundPage';
import { Toaster } from './components/ui/Toaster';
import { Loader2 } from 'lucide-react';
import SplashScreen from './components/ui/SplashScreen';
import ProReminderModal from './components/ui/ProReminderModal';
import UpdateAppSheet from './components/ui/UpdateAppSheet';
import EarningsNewsSheet, { rememberEarningsNews, shouldShowEarningsNews } from './components/ui/EarningsNewsSheet';

// Rotas onde o lembrete de assinatura não deve aparecer (fluxos públicos,
// onboarding, a própria tela de assinatura e o painel DEV)
const PRO_REMINDER_EXCLUDED_ROUTES = ['/login', '/cadastro', '/recuperar-senha', '/password-reset', '/onboarding', '/subscription', '/dev'];

const AppContent: React.FC = () => {
    const { user, loading: authLoading, isPro, updateUserMetadata } = useAuth();
    const { settings, loading: journeyLoading } = useJourneys();
    const navigate = useNavigate();
    const location = useLocation();
    const { toast } = useToast();

    const [isIntercepting, setIsIntercepting] = useState(false);
    const [showSplash, setShowSplash] = useState(true);
    const [showProReminder, setShowProReminder] = useState(false);
    const proReminderShown = useRef(false);
    const [newsPostponed, setNewsPostponed] = useState(false);
    const hasEarningsNews = !newsPostponed && shouldShowEarningsNews(user);

    // O aviso some de vez quando a pessoa chega à tela, pelo botão ou pelo menu.
    useEffect(() => {
        if (location.pathname !== '/earnings' || !shouldShowEarningsNews(user)) return;
        rememberEarningsNews(user.id);
        updateUserMetadata({ earnings_news_seen: true }).catch(error => console.error('Erro ao salvar o aviso como lido:', error));
    }, [location.pathname, user]);

    // Cada tela abre no topo: sem isto a rolagem da tela anterior é mantida.
    useLayoutEffect(() => {
        window.scrollTo(0, 0);
    }, [location.pathname]);

    // Tempo mínimo para a Splash Screen
    useEffect(() => {
        const timer = setTimeout(() => {
            setShowSplash(false);
        }, 3000); // 3 segundos mínimo
        return () => clearTimeout(timer);
    }, []);

    // INTERCEPTADOR DE SESSÃO MANUAL
    const handledAuthHash = useRef('');
    useEffect(() => {
        const handleAuthToken = async () => {
            const hash = window.location.hash;

            // Verifica se há um token de acesso OU um erro do Supabase na URL
            // (formato: #access_token=... ou #error=access_denied&error_code=otp_expired...)
            // O caso de erro acontece sempre que o link de recuperação/confirmação já expirou
            // ou já foi usado — sem esse tratamento, o hash quebrado sobra na URL e o
            // HashRouter cai na rota 404 assim que a splash screen termina.
            // Cada retorno é tratado uma vez só: a segunda passada já não saberia que veio do Google.
            if ((hash.includes('access_token=') || hash.includes('error=')) && hash !== handledAuthHash.current) {
                handledAuthHash.current = hash;
                setIsIntercepting(true);

                try {
                    // Extrai os parâmetros do hash transformando-o em uma query string legível
                    const searchParams = new URLSearchParams(hash.replace(/^#\/?/, '').replace('#', '&'));
                    const accessToken = searchParams.get('access_token');
                    const refreshToken = searchParams.get('refresh_token');
                    const type = searchParams.get('type');
                    const authError = searchParams.get('error');
                    const google = takeGoogleMode();

                    if (authError && google) {
                        // Desistência ou recusa na volta do Google: não é link expirado.
                        const taken = searchParams.get('error_code') === 'identity_already_exists';
                        toast({
                            title: google === 'link' ? 'Google não conectado' : 'Não foi possível entrar com o Google',
                            description: taken ? 'Essa conta Google já está em outro cadastro.' : 'Tente novamente.',
                            variant: 'destructive',
                        });
                        navigate(google === 'link' ? '/settings?aba=conta' : '/login', { replace: true });
                    } else if (authError) {
                        // Link expirado, já utilizado ou inválido: manda para a tela que já
                        // trata esse cenário com uma mensagem amigável (UpdatePasswordPage).
                        navigate('/password-reset', { replace: true });
                    } else if (accessToken && refreshToken) {
                        // Força o Supabase a aceitar essa sessão
                        const { data, error } = await supabase.auth.setSession({
                            access_token: accessToken,
                            refresh_token: refreshToken
                        });

                        if (!error) {
                            if (google && data.user) await fillNameFromGoogle(data.user);
                            // SE FOR RECUPERAÇÃO DE SENHA, VAI PARA A PÁGINA DE TROCA
                            if (type === 'recovery') {
                                navigate('/password-reset', { replace: true });
                            } else if (google === 'link') {
                                toast({ title: 'Google conectado', description: 'Você já pode entrar com ele.' });
                                navigate('/settings?aba=conta', { replace: true });
                            } else {
                                // SE FOR CONFIRMAÇÃO DE CADASTRO OU OUTRO, VAI PARA A HOME
                                navigate('/', { replace: true });
                            }
                        } else {
                            console.error("Erro ao injetar sessão:", error.message);
                            // Mesmo em caso de falha (token expirado/já usado), leva o usuário
                            // para uma tela com mensagem clara em vez de deixá-lo num 404.
                            navigate(type === 'recovery' ? '/password-reset' : '/login', { replace: true });
                        }
                    }
                } catch (err) {
                    console.error("Erro no processamento do token:", err);
                    navigate('/login', { replace: true });
                } finally {
                    // Pequeno delay para garantir que o navigate foi processado
                    setTimeout(() => setIsIntercepting(false), 800);
                }
            }
        };

        handleAuthToken();
    }, [navigate]);

    // Redirecionamento para Onboarding
    useEffect(() => {
        const isPublicRoute = ['/login', '/cadastro', '/recuperar-senha', '/password-reset'].includes(location.pathname);
        if (!authLoading && !journeyLoading && user && !settings && !isPublicRoute) {
            navigate('/onboarding');
        }
    }, [user, settings, authLoading, journeyLoading, location.pathname, navigate]);

    // No dia do aviso de novidade, o lembrete do PRO fica para a próxima abertura.
    useEffect(() => {
        if (hasEarningsNews) proReminderShown.current = true;
    }, [hasEarningsNews]);

    // Lembrete de assinatura: mostra uma vez a cada vez que o app é aberto
    // (não a cada troca de tela) para quem já concluiu o onboarding e não é PRO.
    useEffect(() => {
        if (
            !proReminderShown.current &&
            !hasEarningsNews &&
            !authLoading &&
            !journeyLoading &&
            user &&
            settings &&
            !isPro &&
            !PRO_REMINDER_EXCLUDED_ROUTES.includes(location.pathname)
        ) {
            proReminderShown.current = true;
            setShowProReminder(true);
        }
    }, [authLoading, journeyLoading, user, settings, isPro, location.pathname]);

    // Carregamento Global / Interceptação / Splash Screen
    const shouldShowSplash = showSplash || isIntercepting || (authLoading && !user && !window.location.hash.includes('access_token'));

    if (shouldShowSplash) {
        return <SplashScreen />;
    }

    return (
        <>
        <UpdateAppSheet />
        {showProReminder && <ProReminderModal onClose={() => setShowProReminder(false)} />}
        {hasEarningsNews && settings && location.pathname === '/' && (
            <EarningsNewsSheet onClose={() => setNewsPostponed(true)} onOpen={() => navigate('/earnings')} />
        )}
        <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/cadastro" element={<SignUpPage />} />
            <Route path="/recuperar-senha" element={<ForgotPasswordPage />} />
            <Route path="/password-reset" element={<UpdatePasswordPage />} />
            
            <Route path="/" element={<ProtectedRoute><MainLayout><HomePage /></MainLayout></ProtectedRoute>} />
            <Route path="/journeys" element={<ProtectedRoute><JourneysPage /></ProtectedRoute>} />
            <Route path="/journeys/new" element={<ProtectedRoute><JourneyFormPage /></ProtectedRoute>} />
            <Route path="/journeys/edit/:id" element={<ProtectedRoute><JourneyFormPage /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
            <Route path="/reports" element={<ProtectedRoute><ReportsPage /></ProtectedRoute>} />
            <Route path="/profile" element={<Navigate to="/settings?aba=conta" replace />} />
            <Route path="/earnings" element={<ProtectedRoute><EarningsPage /></ProtectedRoute>} />
            <Route path="/calendar" element={<ProtectedRoute><CalendarPage /></ProtectedRoute>} />
            <Route path="/onboarding" element={<ProtectedRoute><OnboardingPage /></ProtectedRoute>} />
            <Route path="/subscription" element={<ProtectedRoute><SubscriptionPage /></ProtectedRoute>} />
            <Route path="/dev" element={<AdminRoute><MainLayout><DevDashboardPage /></MainLayout></AdminRoute>} />

            <Route path="*" element={<NotFoundPage />} />
        </Routes>
        </>
    );
}

const App: React.FC = () => {
    return (
        <AuthProvider>
            <JourneyProvider>
                <HashRouter>
                    <AppContent />
                </HashRouter>
                <Toaster />
            </JourneyProvider>
        </AuthProvider>
    );
};

export default App;
