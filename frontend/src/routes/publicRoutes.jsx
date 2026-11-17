import { Route } from 'react-router-dom';
import PortfolioPublicPage from '../pages/public/PortfolioPublicPage.jsx';
import PortfolioBadgeDetailPage from '../pages/public/PortfolioBadgeDetailPage.jsx';
import VerifyPage from '../pages/public/VerifyPage.jsx';

export default [
    <Route key="portfolio-public" path="portfolio/:student_id" element={<PortfolioPublicPage />} />,
    <Route key="portfolio-badge-detail" path="portfolio/:student_id/:badge_id" element={<PortfolioBadgeDetailPage />} />,
    <Route key="verify-badge" path="verify/:hash" element={<VerifyPage />} />,
];
