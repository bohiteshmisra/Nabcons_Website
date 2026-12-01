import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth-guard';

export const routes: Routes = [
  {
  path: '',
  pathMatch: 'full',
  loadComponent: () => import('./home/home').then(m => m.Home)
},
  
{
  path: 'about',
  loadComponent: () =>
    import('./pages/about/about').then(m => m.About),

  children: [
    {
      path: '',
      redirectTo: 'overview',
      pathMatch: 'full'
    },
    {
      path: 'overview',
      loadComponent: () =>
        import('./pages/about/overview/overview')
          .then(m => m.Overview)
    },
    {
      path: 'management',
      loadComponent: () =>
        import('./pages/about/management/management')
          .then(m => m.Management)
    },
    {
      path: 'who-we-are',
      loadComponent: () =>
        import('./pages/about/who-we-are/who-we-are')
          .then(m => m.WhoWeAre)
    },
    {
      path: 'annual-return-mgt7',
      loadComponent: () =>
        import('./pages/about/annual-return/annual-return')
          .then(m => m.AnnualReturn)
    },
    {
      path: 'contact-us',
      loadComponent: () =>
        import('./pages/about/contact/contact')
          .then(m => m.Contact)
    }
  ]
},
{
  path: 'domains/agri-livestock-fisheries',
  loadComponent: () =>
    import('./pages/domains/agri-livestock-fisheries/agri-livestock-fisheries')
      .then(m => m.AgriLivestockFisheries)
},
{
  path: 'domains/food-processing-storage',
  loadComponent: () =>
    import('./pages/domains/food-processing-storage/food-processing-storage')
      .then(m => m.FoodProcessingStorage)
},
{
  path: 'domains/third-party-monitoring-infrastructure',
  loadComponent: () =>
    import('./pages/domains/third-party-monitoring-infrastructure/third-party-monitoring-infrastructure')
      .then(m => m.ThirdPartyMonitoringInfrastructure)
},

{
  path: 'domains/banking-finance',
  loadComponent: () =>
    import('./pages/domains/banking-finance/banking-finance')
      .then(m => m.BankingFinance)
},

{
  path: 'domains/socio-economic-studies',
  loadComponent: () =>
    import('./pages/domains/socio-economic-studies/socio-economic-studies')
      .then(m => m.SocioEconomicStudies)
},
{
  path: 'domains/global-business-solutions',
  loadComponent: () =>
    import('./pages/domains/global-business-solutions/global-business-solutions')
      .then(m => m.GlobalBusinessSolutions)
},
{
  path: 'domains/livelihood-skill-development',
  loadComponent: () =>
    import('./pages/domains/livelihood-skill-development/livelihood-skill-development')
      .then(m => m.LivelihoodSkillDevelopment)
},
{
  path: 'events/image-gallery',
  loadComponent: () =>
    import('./pages/events/image-gallery/image-gallery')
      .then(m => m.ImageGallery)
},
{
  path: 'events/international-publication',
  loadComponent: () =>
    import('./pages/events/international-publication/international-publication')
      .then(m => m.InternationalPublication)
},
  {
    path: 'admin/login',
    loadComponent: () => import('./admin/login/login').then(m => m.Login)
  },
  {
    path: 'admin/content',
    canActivate: [authGuard],
    loadComponent: () => import('./admin/content/content').then(m => m.Content)
  },
  {
  path: 'admin/gallery',
  canActivate: [authGuard],
  loadComponent: () =>
    import('./admin/gallery/gallery')
      .then(m => m.GalleryComponent)
},
{
  path: 'admin/annual-reports',
  canActivate: [authGuard],
  loadComponent: () =>
    import('./admin/annual-reports/annual-reports')
      .then(m => m.AnnualReports)
},
{
  path: 'admin/international-publications',
  canActivate: [authGuard],
  loadComponent: () =>
    import('./admin/international-publications/international-publications')
      .then(m => m.InternationalPublications)
},
{
  // Website analytics (own login: user id website_stats)
  path: 'analytics',
  title: 'Website Analytics | NABCONS',
  loadComponent: () =>
    import('./pages/analytics/analytics')
      .then(m => m.AnalyticsPage)
},
  {
  path: 'admin/approvals',
  canActivate: [authGuard],
  loadComponent: () =>
    import('./admin/approvals/approvals')
      .then(m => m.Approvals)
},
  {
  path: 'admin/content/create',
  canActivate: [authGuard],
  loadComponent: () =>
    import('./admin/content-form/content-form')
      .then(m => m.ContentForm)
},
{
  path: 'admin/content/edit/:id',
  canActivate: [authGuard],
  loadComponent: () =>
    import('./admin/content-form/content-form')
      .then(m => m.ContentForm)
},
  {
    path: 'admin',
    canActivate: [authGuard],
    loadComponent: () => import('./admin/dashboard/dashboard').then(m => m.Dashboard)
  },
  {
    path: '**',
    redirectTo: ''
  }
];