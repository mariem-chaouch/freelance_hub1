import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';
import { LoginComponent } from './login/login.component';
import { SigninComponent } from './signin/signin.component';
import { AuthGuard } from './guards/auth.guard';
import { AdminGuard } from './guards/admin.guard';

const routes: Routes = [
  {
    path: '',
    loadChildren: () => import('./welcome/welcome.module').then((m) => m.WelcomePageModule)
  },
  {
    path: 'welcome',
    redirectTo: '',
    pathMatch: 'full'
  },
  {
    path: 'home',canActivate: [AuthGuard],
    loadChildren: () => import('./home/home.module').then( m => m.HomePageModule)
  },
  {
    path: 'gigs',
    canActivate: [AuthGuard],
    loadChildren: () => import('./gigs/gigs.module').then((m) => m.GigsPageModule)
  },
  {
    path: 'login',
    component: LoginComponent
  },
  {
    path: 'signin',
    component: SigninComponent
  },
  {
    path: 'categories',
    redirectTo: 'gigs',
    pathMatch: 'full'
  },
  {
    path: 'category/:id',
    redirectTo: 'gigs'
  },
  {
    path: 'freelancers',
    canActivate: [AuthGuard],
    loadChildren: () =>
      import('./freelancer-profile/freelancer-profile.module').then((m) => m.FreelancerProfilePageModule)
  },
  {
    path: 'freelancer-profile',
    canActivate: [AuthGuard],
    loadChildren: () =>
      import('./freelancer-profile/freelancer-profile.module').then((m) => m.FreelancerProfilePageModule)
  },
  {
    path: 'freelancer-profile/:id',
    canActivate: [AuthGuard],
    loadChildren: () =>
      import('./freelancer-profile/freelancer-profile.module').then((m) => m.FreelancerProfilePageModule)
  },
  {
    path: 'client-profile',
    canActivate: [AuthGuard],
    loadChildren: () =>
      import('./client-profile/client-profile.module').then((m) => m.ClientProfilePageModule)
  },
  {
    path: 'admin',
    canActivate: [AuthGuard, AdminGuard],
    loadChildren: () =>
      import('./admin-dashboard/admin-dashboard.module').then((m) => m.AdminDashboardPageModule)
  },
  {
    path: 'client-offers',
    canActivate: [AuthGuard],
    loadChildren: () =>
      import('./client-offers/client-offers.module').then((m) => m.ClientOffersPageModule)
  },
  {
    path: 'client-offers/:id',
    canActivate: [AuthGuard],
    loadChildren: () =>
      import('./client-offer-detail/client-offer-detail.module').then((m) => m.ClientOfferDetailPageModule)
  },
  {
    path: 'project-detail/:source/:id',
    canActivate: [AuthGuard],
    loadChildren: () =>
      import('./project-detail/project-detail.module').then((m) => m.ProjectDetailPageModule)
  },
  {
    path: 'notifications',
    canActivate: [AuthGuard],
    loadChildren: () =>
      import('./notifications-page/notifications-page.module').then((m) => m.NotificationsPageModule)
  },
  {
    path: 'checkout/:id',
    canActivate: [AuthGuard],
    loadChildren: () =>
      import('./checkout/checkout.module').then((m) => m.CheckoutPageModule)
  },
  {
    path: 'messages',
    canActivate: [AuthGuard],
    loadChildren: () => import('./messages/messages.module').then((m) => m.MessagesPageModule),
  },
  {
    path: 'projects',
    redirectTo: 'gigs',
    pathMatch: 'full'
  },
  {
    path: 'project/:id',
    redirectTo: 'gigs'
  },
  {
    path: 'about',
    redirectTo: 'home',
    pathMatch: 'full'
  },
  {
    path: 'store',
    loadChildren: () => import('./store/store.module').then(m => m.StorePageModule)
  },
  {
    path: '**',
    redirectTo: '',
  },
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule { }
