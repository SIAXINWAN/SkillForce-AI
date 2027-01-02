/* eslint-disable react-refresh/only-export-components */
import { Route } from 'react-router-dom';
import { lazy } from 'react';

const PortfolioPublicPage = lazy(() => import('../pages/public/PortfolioPublicPage.jsx'));
const PortfolioBadgeDetailPage = lazy(() => import('../pages/public/PortfolioBadgeDetailPage.jsx'));
const VerifyPage = lazy(() => import('../pages/public/VerifyPage.jsx'));

export default [
    <Route key="portfolio-public" path="portfolio/:student_id" element={<PortfolioPublicPage />} />,
    <Route key="portfolio-badge-detail" path="portfolio/:student_id/:badge_id" element={<PortfolioBadgeDetailPage />} />,
    <Route key="verify-badge" path="verify/:hash" element={<VerifyPage />} />,
];
