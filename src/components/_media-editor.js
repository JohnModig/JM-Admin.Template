/*---------------------------------------------------------------------------*\
    
    Media editor

    Enhanced file input. Handles uploading and previewing of media files, 
    such as images, video and documents.

    Features: 

    - Supports multiple components
    - Generates preview for images and videos
    - Support for server side processing of media (validation, resize, 
      cropping etc) ({ previewUrl: '(url)' })
    - Support client side validation (file type and size)
    - Support for validation message
    - Support for saving data as url (string) or length (int) via .NET int 
      datatype or explicitly ({ saveAs: 'length'})
    - Support for updating url as an alternative to uploading
    - Support for globalization (change language)
    - No dependencies
    - Browser support: Edge+ (arrow functions)

\*---------------------------------------------------------------------------*/

var mediaEditor = function (config) {
    this.format = {
        image: ['jpg', 'png', 'gif', 'webp', 'svg', 'image', 'thumbnail'],
        video: ['mp4', 'webm'],
        pdf: ['pdf']
    };
    this.links = {
        add: null,
        edit: null,
        delete: null,
        revert: null,
        url: null
    };
    this.text = {
        errorBrowser: 'Sorry, your browser does not support this function.',
        errorFileType: () => { return `File type not allowed (accepted type${this.fileInput.getAttribute('accept').indexOf(',') > -1 ? 's' : ''}: ${this.fileInput.getAttribute('accept').replace(/,/g, ', ')}).`; },
        errorFileSize: () => { return `File size is too big (max ${this.fileInput.getAttribute('data-max-size')} mb).`; },
        errorUploading: 'Error uploading media.',
        invalidUrl: 'Invalid url.',
        unknownFile: 'Unknown file',
        add: 'Add',
        change: 'Change',
        restore: 'Restore',
        delete: 'Delete',
        help: 'Help',
        url: 'Url',
        file: 'file'
    };
    this.fileInput = null;
    this.mediaInput = null;
    this.previewUrl = null;
    this.videoAttributes = null;
    this.message = null;
    this.saveAs = 'url';
    this.preview = () => {
        if (!window.FormData) {
            alert(this.text.errorBrowser);
            console.warn('Media editor error: window.FormData not supported.');
            return;
        }
        if (!window.URL) {
            alert(this.text.errorBrowser);
            console.warn('Media editor error: window.URL not supported.');
            return;
        }
        if (!window.FileReader) {
            alert(this.text.errorBrowser);
            console.warn('Media editor error: window.FileReader not supported.');
            return;
        }
        if (this.fileInput.files.length < 1) {
            this.removeMessage();
            return;
        }
        this.removePreview();
        var file = this.fileInput.files[0];
        // Validate client side
        var boolType = this.validateType(file.name);
        var boolSize = this.validateSize(file.size);
        if (boolType === false || boolSize === false) {
            this.delete();
            if (boolType === false) {
                this.addMessage(this.text.errorFileType(), 'small alert error icon-error');
            }
            if (boolSize === false) {
                this.addMessage(this.text.errorFileSize(), 'small alert error icon-error');
            }
            this.updateForm();
            return;
        }
        if (this.previewUrl === null) {
            // No server side processing (no url provided)
            var reader = new FileReader();
            reader.onload = (e) => {
                // Success
                console.log('Media editor: ✔️ Upload complete.');
                // Preview image
                var imgUrl = window.URL.createObjectURL(file);
                this.createPreview(imgUrl, file.type, file.name);
                // Set values
                this.mediaInput.value = file.size;
                this.toggleLinks();
                this.updateForm();
                // Remove loader message
                this.removeMessage();
                // Fire event
                this.mediaInput.dispatchEvent(new Event('change'));
            }
            reader.readAsDataURL(file);
            return;
        }
        // Server side processing, post to url via Fetch
        var data = new FormData();
        data.append(this.fileInput.name, file);
        fetch(this.previewUrl, { method: 'post', body: data })
            .then((response) => {
                if (response.ok) return response.blob();
                return Promise.reject();
            })
            .then((blob) => {
                // Success
                console.log('Media editor: ✔️ Upload complete.');
                // Preview image
                var imgUrl = window.URL.createObjectURL(blob);
                this.createPreview(imgUrl, blob.type);
                // Set values
                this.mediaInput.value = blob.size;
                this.toggleLinks();
                this.updateForm();
                // Remove loader message
                this.removeMessage();
                // Fire event
                this.mediaInput.dispatchEvent(new Event('change'));
            })
            .catch((error) => {
                // Error
                this.delete();
                this.addMessage(this.text.errorUploading, 'small alert error icon-error');
                this.updateForm();
                // Log error
                console.error(`Media editor: 🚩 Upload failed.`);
            })
    };
    this.validateType = (fileName) => {
        if (this.fileInput.hasAttribute('accept') === false) {
            return true;
        }
        if (this.fileInput.getAttribute('accept') === '') {
            return true;
        }
        if (fileName.lastIndexOf('.') < 0) {
            return false;
        }
        var ext = fileName.substr(fileName.lastIndexOf('.')).toLowerCase();
        var acceptedFormats = this.fileInput.getAttribute('accept').split(',').map(item => item.trim());
        return (acceptedFormats.indexOf(ext) > -1);
    };
    this.validateSize = (fileSize) => {
        if (this.fileInput.hasAttribute('data-max-size') === false) {
            return true;
        }
        var maxMb = parseFloat(this.fileInput.getAttribute('data-max-size'));
        if (isNaN(maxMb)) {
            return true;
        }
        return (fileSize / 1024 / 1024) < maxMb;
    };
    this.updateForm = () => {
        var el = this.fileInput.closest('form');
        if (el) {
            el.dispatchEvent(new Event('change'));
        }
    };
    this.closeContextMenu = () => {
        if (!this.links) {
            return;
        }
        var el = this.links.add.closest('details');
        if (el) {
            el.removeAttribute('open');
        }
    };
    this.delete = () => {
        this.removePreview();
        this.fileInput.value = '';
        this.mediaInput.value = '';
        this.links.add.style.display = 'block';
        this.links.edit.style.display = 'none';
        this.links.delete.style.display = 'none';
        this.removeMessage();
        this.toggleLinks();
    };
    this.revert = () => {
        this.delete();
        if (this.saveAs === 'length' && this.mediaInput.hasAttribute('data-original') && this.mediaInput.hasAttribute('data-original-url')) {
            this.mediaInput.value = this.mediaInput.getAttribute('data-original');
            this.createPreview(this.mediaInput.getAttribute('data-original-url'));
        }
        else if (this.mediaInput.hasAttribute('data-original')) {
            this.delete();
            this.mediaInput.value = this.mediaInput.getAttribute('data-original');
            this.createPreview(this.mediaInput.getAttribute('data-original'));
        }
        this.toggleLinks();
    };
    this.toggleLinks = () => {
        if (this.mediaInput.value === '') {
            this.links.add.style.display = 'block';
            this.links.edit.style.display = 'none';
            this.links.delete.style.display = 'none';
            if (this.links.revert) {
                this.links.revert.style.display = 'block';
            }
        }
        else {
            this.links.add.style.display = 'none';
            this.links.edit.style.display = 'block';
            this.links.delete.style.display = 'block';
            if (this.links.revert && this.mediaInput.value === this.mediaInput.getAttribute('data-original')) {
                this.links.revert.style.display = 'none';
            }
            else if (this.links.revert) {
                this.links.revert.style.display = 'block';
            }
        }
    };
    this.removePreview = () => {
        var els = this.mediaInput.parentElement.querySelectorAll('.preview');
        for (var i = 0; i < els.length; i++) {
            // URL.revokeObjectURL to release memory (get rid of blob when loaded)
            if (els[i].hasAttribute('src') && els[i].getAttribute('src').startsWith('blob:')) {
                window.URL.revokeObjectURL(els[i].getAttribute('src'));
            }
            els[i].remove();
        }
    };
    this.createPreview = (url, contentType, fileName) => {
        // Format
        var mediaFormat = null;
        if (!contentType) {
            // Get format via url
            var urlWithoutQueryString = url.split('?', 1)[0];
            if (this.format.image.some(ext => { return urlWithoutQueryString.endsWith(ext); })) {
                mediaFormat = 'image';
            }
            else if (this.format.video.some(ext => { return urlWithoutQueryString.endsWith(ext); })) {
                mediaFormat = 'video';
            }
            else if (this.format.pdf.some(ext => { return urlWithoutQueryString.endsWith(ext); })) {
                mediaFormat = 'pdf';
            }
            else if (url.startsWith('data:image/')) {
                mediaFormat = 'image';
            }
            else if (url.startsWith('data:video/')) {
                mediaFormat = 'video';
            }
            else if (url.startsWith('data:application/pdf')) {
                mediaFormat = 'pdf';
            }
            else {
                // Get content type via fetch
                fetch(url)
                    .then((response) => {
                        if (response.ok) return response.headers.get("Content-Type");
                        return Promise.reject();
                    })
                    .then((responseContentType) => {
                        // Create new preview with content type from url
                        this.removePreview();
                        this.createPreview(url, responseContentType);
                    })
            }
        }
        else {
            // Get format via content type
            if (contentType.startsWith('image/')) {
                mediaFormat = 'image';
            }
            else if (contentType.startsWith('video/')) {
                mediaFormat = 'video';
            }
            else if (contentType === 'application/pdf') {
                mediaFormat = 'pdf';
            }
        }
        var html;
        // Preview element
        switch (mediaFormat) {
            case 'image':
                html = '<img class="preview" src="' + url + '" style="display:block;max-width:100%;" />';
                break;
            case 'video':
                html = '<video class="preview" playsinline ' + this.videoAttributes + ' style="display:block;max-width:100%;"><source src="' + url + '" type="video/mp4"></video>';
                break;
            case 'pdf':
                html = '<svg version="1.1" class="preview icon pdf" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 448 448" style="display: block; position: absolute;"><path fill="#000" opacity="0.5" d="M367 95c9.25 9.25 17 27.75 17 41v288c0 13.25-10.75 24-24 24h-336c-13.25 0-24-10.75-24-24v-400c0-13.25 10.75-24 24-24h224c13.25 0 31.75 7.75 41 17zM256 34v94h94c-1.5-4.25-3.75-8.5-5.5-10.25l-78.25-78.25c-1.75-1.75-6-4-10.25-5.5zM352 416v-256h-104c-13.25 0-24-10.75-24-24v-104h-192v384h320zM223.5 267.75c6.25 5 13.25 9.5 21 14 10.5-1.25 20.25-1.75 29.25-1.75 16.75 0 38 2 44.25 12.25 1.75 2.5 3.25 7 0.5 13-0.25 0.25-0.5 0.75-0.75 1v0.25c-0.75 4.5-4.5 9.5-17.75 9.5-16 0-40.25-7.25-61.25-18.25-34.75 3.75-71.25 11.5-98 20.75-25.75 44-45.5 65.5-60.5 65.5-2.5 0-4.75-0.5-7-1.75l-6-3c-0.75-0.25-1-0.75-1.5-1.25-1.25-1.25-2.25-4-1.5-9 2.5-11.5 16-30.75 47-47 2-1.25 4.5-0.5 5.75 1.5 0.25 0.25 0.5 0.75 0.5 1 7.75-12.75 16.75-29 26.75-49.25 11.25-22.5 20-44.5 26-65.5-8-27.25-10.5-55.25-6-71.75 1.75-6.25 5.5-10 10.5-10h5.5c3.75 0 6.75 1.25 8.75 3.75 3 3.5 3.75 9 2.25 17-0.25 0.75-0.5 1.5-1 2 0.25 0.75 0.25 1.25 0.25 2v7.5c-0.25 15.75-0.5 30.75-3.5 48 8.75 26.25 21.75 47.5 36.5 59.5zM79.5 370.5c7.5-3.5 18.25-14.25 34.25-39.5-18.75 14.5-30.5 31-34.25 39.5zM179 140.5c-2.5 7-2.5 19-0.5 33 0.75-4 1.25-7.75 1.75-11 0.5-4.25 1.25-7.75 1.75-10.75 0.25-0.75 0.5-1.25 1-2-0.25-0.25-0.25-0.75-0.5-1.25-0.25-4.5-1.75-7.25-3.25-9 0 0.5-0.25 0.75-0.25 1zM148 305.75c22-8.75 46.5-15.75 71-20.25-2.5-2-5-3.75-7.25-5.75-12.25-10.75-23.25-25.75-31.75-44-4.75 15.25-11.75 31.5-20.75 49.25-3.75 7-7.5 14-11.25 20.75zM309.5 301.75c-1.25-1.25-7.75-6-35-6 12.25 4.5 23.5 7 31 7 2.25 0 3.5 0 4.5-0.25 0-0.25-0.25-0.5-0.5-0.75z"></path></svg><p class="preview" style="margin:0 0 0 1.6em;font-size:0.75rem;color:black;opacity:0.75;">';
                if (url.startsWith('data:')) {
                    html += 'pdf';
                }
                else {
                    html += '<a href="' + url + '" target="_blank" title="Open file" style="color:black;text-decoration:none;">pdf</a>';
                }
                html += '</p>';
                break;
            default:
                var fName = '';
                if (fileName && fileName.lastIndexOf('.') > -1) {
                    fName = fileName.substr(fileName.lastIndexOf('.') + 1);
                }
                else if (contentType) {
                    fName = contentType.substr(contentType.lastIndexOf('.') + 1);
                }
                else if (url.lastIndexOf('.') > -1) {
                    fName = url.substr(url.lastIndexOf('.') + 1);
                }
                if (fName === '') {
                    fName = this.text.unknownFile;
                }
                html = '<svg version="1.1" class="preview icon unknown" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 448 448" style="display: block; position: absolute;"><path fill="#000" opacity="0.5" d="M367,95c9.3,9.3,17,27.8,17,41v288c0,13.3-10.8,24-24,24H24c-13.3,0-24-10.8-24-24V24C0,10.8,10.8,0,24,0h224 c13.3,0,31.8,7.8,41,17L367,95z M256,34v94h94c-1.5-4.3-3.8-8.5-5.5-10.3l-78.3-78.3C264.5,37.8,260.3,35.5,256,34z M352,416V160 H248c-13.3,0-24-10.8-24-24V32H32v384H352z" /></svg><p class="preview" style="margin:0 1.5em 0 1.6em;font-size:0.75rem;color:black;opacity:0.75;overflow:hidden;">' + fName + '</p>';
        }
        this.mediaInput.insertAdjacentHTML('afterend', html);
    };
    this.removeMessage = () => {
        if (this.message) {
            this.message.remove();
        }
    };
    this.addMessage = (message, className) => {
        if (this.message) {
            this.message.remove();
        }
        this.message = document.createElement('span');
        this.message.className = className;
        this.message.textContent = message;
        this.mediaInput.insertAdjacentElement('afterend', this.message);
    };
    this.constructor = function (configuration) {
        // Validate configuration
        if (!configuration.input) {
            console.error('Media editor error: 🚩 Input element is not configured correctly.');
            return;
        }
        else if (configuration.input.nodeName !== 'INPUT') {
            console.error('Media editor error: 🚩 Input element must be an <input> tag.');
            return;
        }
        // Preview url
        if (configuration.previewUrl) {
            this.previewUrl = configuration.previewUrl;
        }
        // Text
        if (typeof (configuration.text) === 'object') {
            this.text = configuration.text;
        }
        // Media input
        this.mediaInput = configuration.input;
        // Save result as url (string) or length (int)?
        if (this.mediaInput.hasAttribute('data-val-number') || configuration.saveAs === 'length') {
            this.saveAs = 'length';
        }
        // Values for revert
        this.mediaInput.setAttribute('data-original', this.mediaInput.value);
        if (this.saveAs === 'length' && configuration.defaultMedia) {
            this.mediaInput.setAttribute('data-original-url', configuration.defaultMedia);
        }
        // Wrapper
        var wrapper = document.createElement('div');
        this.mediaInput.insertAdjacentElement('beforebegin', wrapper);
        wrapper.appendChild(this.mediaInput);
        wrapper.className = 'media-editor';
        wrapper.setAttribute('style', 'position: relative;');
        // File input
        this.fileInput = document.createElement('input');
        this.fileInput.setAttribute('type', 'file');
        this.fileInput.setAttribute('tabindex', '-1');
        this.fileInput.setAttribute('style', 'position:absolute;left:100vw;z-index:-1;');
        if (configuration.accept) {
            this.fileInput.setAttribute('accept', configuration.accept);
        }
        else if (this.mediaInput.hasAttribute('data-val-file-accept')) {
            this.fileInput.setAttribute('accept', this.mediaInput.getAttribute('data-val-file-accept'));
        }
        if (configuration.maxSize) {
            this.fileInput.setAttribute('data-max-size', configuration.maxSize);
        }
        if (configuration.fileInputName) {
            this.fileInput.name = configuration.fileInputName;
        }
        else if (this.mediaInput.hasAttribute('name')) {
            this.fileInput.name = `${this.mediaInput.name}_new`;
        }
        else {
            this.fileInput.name = 'media';
            console.warn('Media editor warning: "fileInputName" is not configured. Name is set to "media".');
        }
        this.fileInput.onclick = (e) => {
            this.addMessage('', 'loading');
        }
        this.fileInput.onchange = (e) => {
            this.preview();
        }
        this.fileInput.oncancel = (e) => {
            this.removeMessage();
        }
        wrapper.insertAdjacentElement('beforeend', this.fileInput);
        // Context menu
        wrapper.insertAdjacentHTML('beforeend', `<details><summary></summary><nav><a class="add icon-add" href="#">${this.text.add}</a><a class="edit icon-edit" href="#">${this.text.change}</a><a class="delete icon-delete" href="#">${this.text.delete}</a></details>`);
        this.links.add = wrapper.querySelector('details a.add');
        this.links.edit = wrapper.querySelector('details a.edit');
        this.links.delete = wrapper.querySelector('details a.delete');
        this.links.add.onclick = (e) => {
            this.fileInput.click();
            e.preventDefault();
        }
        this.links.edit.onclick = (e) => {
            this.fileInput.click();
            e.preventDefault();
        }
        this.links.delete.onclick = (e) => {
            this.delete();
            var el = this.fileInput.closest('form');
            if (el) {
                el.dispatchEvent(new Event('change'));
            }
            e.preventDefault();
        }
        wrapper.addEventListener('click', (e) => {
            if (e.target === e.currentTarget || e.target.nodeName === 'IMG') {
                const el = this.links.add.closest('details');
                el.open = el.open ? false : true;
            }
        });
        // Revert link
        if ((this.saveAs === 'length' && this.mediaInput.hasAttribute('data-original') && this.mediaInput.hasAttribute('data-original-url')) || (this.saveAs === 'url' && this.mediaInput.hasAttribute('data-original') && this.mediaInput.getAttribute('data-original').length > 0)) {
            wrapper.querySelector('details nav').insertAdjacentHTML('beforeend', `<a href="#" class="revert icon-restart">${this.text.restore}</a>`);
            this.links.revert = wrapper.querySelector('details a.revert');
            this.links.revert.onclick = (e) => {
                this.revert();
                e.preventDefault();
            }
        }
        this.toggleLinks();
        // Help text via dialog.js
        if (configuration.help && typeof dialog === 'object') {
            wrapper.querySelector('details nav').insertAdjacentHTML('beforeend', `<hr /><a href="#" class="icon-help" ${dialog.settings.attribute}="${configuration.help}">${this.text.help}</a>`);
            wrapper.querySelector('details nav a:last-child').addEventListener('click', function (e) {
                dialog.open.fromAttribute(this, e.detail === 0);
                e.preventDefault();
            });
        }
        // Url editor via dialog.js
        if (this.saveAs === 'url' && configuration.urlEditor && typeof dialog === 'object') {
            this.links.edit.insertAdjacentHTML('afterend', `<a href="#" class="url icon-link" ${dialog.settings.attribute}="${configuration.urlEditor}">${this.text.url}</a>`);
            wrapper.querySelector('details a.url').addEventListener('click', function (e) {
                dialog.open.fromAttribute(this, e.detail === 0);
                e.preventDefault();
            });
            this.urlEditorInput = document.querySelector(configuration.urlEditor + ' input[type=text]');
            this.closeUrlEditorDialog = () => {
                var el = document.querySelector(configuration.urlEditor);
                if (el.nodeName === 'DIALOG') el.close();
            }
            if (this.urlEditorInput) {
                // Update the url editor
                this.updateUrlEditorInput = () => {
                    if (this.fileInput.value !== '' && /[0-9]+/.test(this.mediaInput.value)) {
                        this.urlEditorInput.value = '(' + this.text.file + ')';
                    }
                    else {
                        this.urlEditorInput.value = this.mediaInput.value;
                    }
                }
                this.updateUrlEditorInput();
                this.mediaInput.addEventListener('change', (e) => {
                    this.updateUrlEditorInput();
                });
                // Extend functions to update the url editor
                var base_revert = this.revert;
                this.revert = () => {
                    base_revert();
                    this.updateUrlEditorInput();
                }
                var base_delete = this.delete;
                this.delete = () => {
                    base_delete();
                    this.updateUrlEditorInput();
                }
                this.urlEditorInput.addEventListener('change', () => {
                    if (this.urlEditorInput.value.trim() === '') {
                        this.delete();
                        this.closeUrlEditorDialog();
                        return;
                    }
                    // Create loader message
                    this.addMessage('', 'loading');
                    // Check url via Fetch
                    fetch(this.urlEditorInput.value)
                        .then((response) => {
                            if (response.ok) return response.headers.get("Content-Type");
                            return Promise.reject();
                        })
                        .then((contentType) => {
                            // Success
                            // Validate content type
                            if (!(contentType.startsWith('image/') || contentType.startsWith('video/') || contentType === 'application/pdf')) {
                                return Promise.reject();
                            }
                            // Preview image
                            this.removePreview();
                            this.createPreview(this.urlEditorInput.value, contentType);
                            // Set values
                            this.mediaInput.value = this.urlEditorInput.value;
                            this.fileInput.value = '';
                            this.toggleLinks();
                            this.updateForm();
                            // Remove loader message
                            this.removeMessage();
                            // Log success
                            console.log('Media editor: ✔️ Url applied.');
                            // Close url editor dialog
                            this.closeUrlEditorDialog();
                        })
                        .catch((error) => {
                            // Error
                            this.delete();
                            this.addMessage(this.text.invalidUrl, 'small alert error icon-error');
                            this.updateForm();
                            // Log error
                            console.error(`Media editor: 🚩 Invalid url.`);
                            // Close url editor dialog
                            this.closeUrlEditorDialog();
                        })
                });
            }
        }
        // Close context menu on all links
        wrapper.querySelectorAll('details nav a').forEach((el) => el.addEventListener('click', () => this.closeContextMenu()));
        // Label
        var label = document.querySelector('label[for="' + this.mediaInput.id + '"]');
        if (label) {
            label.removeAttribute('for');
            label.addEventListener('click', () => {
                this.mediaInput.parentElement.focus();
            });
        }
        // Video
        this.videoAttributes = configuration.videoAttributes;
        // Preview media
        if (this.saveAs === 'url' && this.mediaInput.value.length > 0) {
            this.createPreview(this.mediaInput.value);
        }
        else if (this.saveAs === 'length' && configuration.defaultMedia) {
            this.createPreview(configuration.defaultMedia);
        }
        console.log('Media editor ready.')
    }
    this.constructor(config);
}