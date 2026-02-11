import { HttpClient } from '@angular/common/http';
import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { FormsModule } from '@angular/forms';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { CommonModule } from '@angular/common';
import { NgSelectModule } from '@ng-select/ng-select';


@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, FormsModule, CommonModule, NgSelectModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  // extractedLabels: any[] = [];

  supportedLanguages = [
    { code: 'en', name: 'English', fileName: 'english' },
    { code: 'hi', name: 'Hindi', fileName: 'hindi' },
    { code: 'mr', name: 'Marathi', fileName: 'marathi' },
    { code: 'te', name: 'Telugu', fileName: 'telugu' }
  ];

  labelKeys: string[] = [
    'Label',
    'PlaceHolder',
    'LabelTooltip',
    'LengthErrorMessage',
    'Pattern1ErrorMessage',
    'RequiredErrorMessage'
  ];

  extractedLabels: { original: string }[] = [];

  selectedLanguageCodes: string[] = [];
  exportFormat: 'excel' | 'json' = 'excel';
  multiLangTranslations: any = {};
  jsonInput: string = '';
  uploadError: string = '';
  Object = Object;

  constructor(private http: HttpClient) { }

  handleJsonUpload(event: any): void {
    const file = event.target.files[0];
    this.uploadError = '';
    if (file && file.type === 'application/json') {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result as string);
          this.extractLabels(parsed);
        } catch {
          this.uploadError = 'Invalid JSON format.';
        }
      };
      reader.readAsText(file);
    } else {
      this.uploadError = 'Please upload a valid .json file.';
    }
  }

  parseJsonAndExtractText(parsed: any[]) {
  this.extractedLabels = [];

  parsed.forEach(item => {
    this.labelKeys.forEach(key => {
      if (item[key] && item[key].trim() !== '') {
        this.extractedLabels.push({ original: item[key] });
      }
    });
  });

  // Remove duplicates (optional but recommended)
  this.extractedLabels = this.extractedLabels.filter(
    (item, index, self) =>
      index === self.findIndex(t => t.original === item.original)
  );

  console.log('Extracted for translation:', this.extractedLabels);
}

  // parsePastedJson(): void {
  //   this.uploadError = '';
  //   try {
  //     const parsed = JSON.parse(this.jsonInput);
  //     this.extractLabels(parsed);
  //   } catch {
  //     this.uploadError = 'Invalid JSON format.';
  //   }
  // }

  parsePastedJson() {
  try {
    const parsed = JSON.parse(this.jsonInput);
    this.parseJsonAndExtractText(parsed); // ← CALLED HERE
    this.uploadError = '';
  } catch (error) {
    this.uploadError = 'Invalid JSON format.';
  }
}

  extractLabels(parsed: any[]): void {
    this.extractedLabels = [];
    parsed.forEach(item => {
      this.labelKeys.forEach(key => {
        if (item[key]) {
          this.extractedLabels.push({ original: item[key] });
          console.log(this.extractedLabels);
        }
      });
    });
  }

  async translateAll(texts: any[], langCode: string): Promise<any[]> {
    const translatedResults = [];
    for (let item of texts) {
      const url = `http://172.22.9.28:3000/translate?text=${encodeURIComponent(item.original)}&targetLang=${langCode}`;
      try {
        const response: any = await this.http.get(url).toPromise();
        const translatedText = response.translatedText;
        translatedResults.push({ ...item, translated: translatedText });
        await this.delay(300); // Delay to avoid rate limits
      } catch (error) {
        translatedResults.push({ ...item, translated: 'Translation Failed' });
      }
    }
    return translatedResults;
  }


  async startTranslation() {
    if (!this.extractedLabels.length) {
      alert('Please provide label data first.');
      return;
    }

    this.multiLangTranslations = {};

    for (const lang of this.selectedLanguageCodes) {
      const translated = await this.translateAll(this.extractedLabels, lang);
      this.multiLangTranslations[lang] = translated;
    }

    alert('Translation completed. You can now export.');
  }

  // downloadTranslatedData() {
  //   if (this.exportFormat === 'excel') {
  //     this.downloadMultiLangExcel();
  //   } else {
  //     this.downloadMultiLangJSONAsZip();
  //   }
  // }

  downloadTranslatedData() {

    if (!this.multiLangTranslations || !this.selectedLanguageCodes.length) return;


    const zip = new JSZip();

    this.selectedLanguageCodes.forEach(lang => {
      const langData = this.multiLangTranslations[lang];
      const outputJson: any = {};

      langData.forEach((item: any) => {
        outputJson[item.original] = item.translated;
      });

      const jsonStr = JSON.stringify(outputJson, null, 2);
      zip.file(`${lang}.json`, jsonStr);
    });

    zip.generateAsync({ type: 'blob' }).then(content => {
      const blobUrl = window.URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = 'translations.zip';
      a.click();
      window.URL.revokeObjectURL(blobUrl);
    });
  }

  downloadMultiLangExcel() {
    const wb = XLSX.utils.book_new();

    Object.keys(this.multiLangTranslations).forEach(lang => {
      const rows = this.multiLangTranslations[lang].map((item: any) => ({
        LabelType: item.key,
        OriginalText: item.original,
        TranslatedText: item.translated
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, lang.toUpperCase());
    });

    XLSX.writeFile(wb, 'multi_lang_translation.xlsx');
  }

  downloadMultiLangJSONAsZip() {
    const zip = new JSZip();

    Object.keys(this.multiLangTranslations).forEach(langCode => {
      const lang = this.supportedLanguages.find(l => l.code === langCode);
      const fileName = lang?.fileName || langCode; // fallback to code if not found
      const data = this.multiLangTranslations[langCode];

      const jsonObj: any = {};
      data.forEach((item: any) => {
        jsonObj[item.original] = item.translated;
      });

      zip.file(`${fileName}.json`, JSON.stringify(jsonObj, null, 2));
    });

    zip.generateAsync({ type: 'blob' }).then(content => {
      saveAs(content, 'multi_lang_translation.zip');
    });
  }


  delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  getLanguageNameByCode(code: string): string {
    const lang = this.supportedLanguages.find(l => l.code === code);
    return lang ? lang.name : code;
  }
}