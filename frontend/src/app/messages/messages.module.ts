import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { ConversationPage } from './conversation.page';
import { MessagesPageRoutingModule } from './messages-routing.module';
import { MessagesPage } from './messages.page';
import { AuthShellModule } from '../shared/auth-shell.module';

@NgModule({
  imports: [CommonModule, FormsModule, IonicModule, MessagesPageRoutingModule, AuthShellModule],
  declarations: [MessagesPage, ConversationPage],
})
export class MessagesPageModule {}
